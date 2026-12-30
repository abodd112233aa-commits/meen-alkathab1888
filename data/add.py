# يبني data/questions.json: الأسئلة الأصلية (1..42) ثم ملفات data/src. المعرّفات تُضاف في الآخر فقط حتى يبقى سجل التكرار صحيحاً.
import json, re
Q = json.load(open('data/questions.json', encoding='utf-8'))[:42]
split = lambda s: [x.strip() for x in s.split(',') if x.strip()]
seen = {re.sub(r'\s+', ' ', q['prompt']) for q in Q}
for name in ['geo', 'foot', 'food', 'talk', 'movies', 'gen', 'riddle']:
    cat, mode = None, None
    for line in open(f'data/src/{name}.txt', encoding='utf-8'):
        line = line.strip()
        if not line: continue
        if line.startswith('#'):
            cat = cat or line[1:].strip(); continue
        if line.startswith('@'):
            mode = line; continue
        p = line.split('|') + ['']
        prompt = f'عاصمة {p[0]} هي ______' if mode == '@CAP' else p[0]
        if prompt in seen: continue
        seen.add(prompt)
        Q.append(dict(id=len(Q) + 1, category=cat, prompt=prompt, answer=p[1], fallbackLies=split(p[2]), aliases=split(p[3])))
json.dump(Q, open('data/questions.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
import collections
print(len(Q), dict(collections.Counter(q['category'] for q in Q)))
