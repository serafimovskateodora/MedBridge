"""Run from backend with python -m unittest test_local. Uses temporary SQLite only."""
import gc
import os
from pathlib import Path
import tempfile
import unittest
from fastapi import HTTPException

tmp=tempfile.TemporaryDirectory()
os.environ["MEDBRIDGE_DB"]=str(Path(tmp.name)/"test.db")
os.environ.pop("VEZILKA_KEY",None)
from app import db,main,fund,services
from app.dossiers import Application,Feedback,Decision

routes={(m,r.path):r.endpoint for r in main.app.routes if hasattr(r,"methods") for m in r.methods}
def post(path,*args):
    return routes["POST","/api/"+path](*args)

def listing(user):
    return routes["GET","/api/dossiers"](user)

def tearDownModule():
    main.CONN.close()
    gc.collect()
    tmp.cleanup()

class Demo(unittest.TestCase):
    def setUp(self):
        def create(role):
            result=main.register(main.RegisterIn(name="Тест",email=self._testMethodName+role+"@demo.invalid",
                                                  password="temporary",role=role))
            return result["user"]
        self.student=create("student")
        self.prof=create("professor")
        self.other=main.demo_login("professor")["user"]
        self.f=main.demo_login("foundation")["user"]
        self.b=Application(subjects="Онкологија 9",field="Онкологија",gpa=8.7,year=5,completion=86,
                            hours=220,internships=2,projects=3,cost=9000,professor=self.prof["id"])
        self.id=post("apply/{key}","debar-2",self.b,self.student)["id"]
        self.review=Feedback(text="Добро ги анализира наодите.",verdict="Препорачувам")
    def sign(self):
        post("dossiers/{did}/feedback",self.id,self.review,self.prof)
    def grant(self,n,v=1):
        return post("dossiers/{did}/award",self.id,Decision(amount=n,version=v),self.f)
    def test_visibility(self):
        self.assertEqual([r["id"] for r in listing(self.prof)],[self.id])
        self.assertNotIn(self.id,[r["id"] for r in listing(self.other)])
        with self.assertRaises(HTTPException):
            post("dossiers/{did}/feedback",self.id,self.review,self.other)
        with self.assertRaises(HTTPException):
            main.need("foundation")(self.student)
        with self.assertRaises(HTTPException):
            main.demo_login("patient")
    def test_feedback(self):
        before=listing(self.student)[0]
        self.sign()
        after=listing(self.student)[0]
        self.assertEqual(after["points"],70.7)
        self.assertEqual(before["proposed"],after["proposed"])
        self.assertEqual(after["reviews"][0]["text"],self.review.text)
        with self.assertRaises(HTTPException):
            self.sign()
    def test_balance(self):
        with self.assertRaises(HTTPException):
            self.grant(100,0)
        self.sign()
        total=listing(self.student)[0]["available"]
        with self.assertRaises(HTTPException):
            self.grant(10000)
        self.grant(123)
        d=listing(self.student)[0]
        self.assertEqual((d["available"],d["award"]),(total-123,123))
        with self.assertRaises(HTTPException):
            self.grant(123)
        with self.assertRaises(HTTPException):
            post("apply/{key}","debar-2",self.b,self.student)
        post("gifts",fund.Donation(key="debar-2",amount=10),self.f)
        self.assertEqual(listing(self.student)[0]["available"],total-113)
    def test_replacement(self):
        self.sign()
        self.b.gpa=9.6
        post("apply/{key}","debar-2",self.b,self.student)
        self.assertIsNone(listing(self.student)[0]["reviews"][0]["text"])
        with self.assertRaises(HTTPException):
            self.grant(10)
    def test_more_professors(self):
        self.sign()
        post("dossiers/{did}/ask/{pid}",self.id,self.other["id"],self.student)
        self.assertEqual(len(listing(self.student)[0]["reviews"]),2)
        with self.assertRaises(HTTPException):
            self.grant(10)
        with self.assertRaises(HTTPException):
            post("dossiers/{did}/ask/{pid}",self.id,self.other["id"],self.student)
    def test_local(self):
        with self.assertRaises(HTTPException) as error:
            services.call("audio/speech",{})
        self.assertEqual(error.exception.status_code,503)
        self.assertTrue(listing(self.student))

