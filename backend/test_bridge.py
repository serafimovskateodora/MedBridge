import unittest,os
from unittest.mock import patch
from app import bridge as b, services as s
class Bridge(unittest.TestCase):
    def test_ocr(self):
        with patch.object(s,'call',return_value={'pages':[{'markdown':'Физиологија 10'}]}) as m:
            self.assertEqual(b.read(s.Media(data='data:image/png;base64,YQ==',model='paddleocr-v8'))['text'],'Физиологија 10')
            self.assertEqual(m.call_args.args[0],'ocr')
    def test_guard(self):
        with patch.object(s,'call') as m:
            with self.assertRaises(s.HTTPException): b.draft(s.Note(text='a@example.org'))
            m.assert_not_called()
    def test_ranking(self):
        with patch.object(s,'chat',side_effect=['{"entities":[]}',"Опис"]),patch.object(s,'call',return_value={'data':[dict(index=i,embedding=[1,i]) for i in range(7)]}):
            self.assertEqual(b.match(s.Note(text='Физиологија'))['fields'],list(b.areas)[:3])
    def test_draft(self):
        with patch.object(s,'chat',side_effect=['{"entities":[]}',"Пракса"]) as m:
            self.assertEqual(b.draft(s.Note(text='Пракса'))['text'],'Пракса')
            self.assertEqual(m.call_args.args[0],'qwen4-7')
    def test_voice(self):
        with patch.dict(os.environ,{'OMNIVOICE_VOICE':''}):
            with self.assertRaises(s.HTTPException): b.voice(s.Note(text="Пракса"))
    def test_audio(self):
        with patch.object(s,'call',return_value={'text':'Пример'}) as m:
            for name in ['moonshine-base','moonshine-tiny','whisper']:
                self.assertEqual(b.read(s.Media(model=name,data='data:audio/wav;base64,YQ=='))['text'],'Пример')
                self.assertIn(name.encode(),m.call_args.args[1])
