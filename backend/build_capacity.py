"""Build an aggregate educational benchmark from PhysioNet MIMIC-IV Demo 2.2."""
import csv, gzip, io, json, sys, urllib.request
from pathlib import Path
from datetime import datetime
import numpy as np
from sklearn.model_selection import GroupKFold, cross_val_predict
from sklearn.feature_extraction import DictVectorizer
from sklearn.tree import DecisionTreeRegressor
from sklearn.pipeline import make_pipeline

url = 'https://physionet.org/files/mimic-iv-demo/2.2/hosp/admissions.csv.gz'
raw = Path(sys.argv[1]).read_bytes() if len(sys.argv)>1 else urllib.request.urlopen(url, timeout=30).read()
X,y,groups=[],[],[]
for r in csv.DictReader(io.StringIO(gzip.decompress(raw).decode())):
    days=(datetime.fromisoformat(r['dischtime'])-datetime.fromisoformat(r['admittime'])).total_seconds()/86400
    if days>=0:
        X.append({'type':r['admission_type'],'source':r['admission_location']})
        groups.append(r['subject_id'])
        y.append(days)
model=make_pipeline(DictVectorizer(sparse=False),DecisionTreeRegressor(max_depth=3,min_samples_leaf=12,criterion='absolute_error',random_state=41))
pred=cross_val_predict(model,X,y,groups=groups,cv=GroupKFold(5))
model.fit(X,y)
cases=[dict(x,days=round(float(model.predict([x])[0]),1)) for x in sorted({tuple(x.values()):x for x in X}.values(),key=lambda x:x['type'])]
Path(__file__).with_name('capacity.json').write_text(json.dumps(dict(n=len(y),people=len(set(groups)),mae=round(float(np.mean(abs(pred-y))),2),cases=cases),indent=2))

