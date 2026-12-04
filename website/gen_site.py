import json
cmd=None
for line in open('/root/.claude/projects/-home-user/20311e21-ae1c-5470-8cd8-f0655b53ee2d.jsonl'):
    try: o=json.loads(line)
    except: continue
    m=o.get('message') or {}
    c=m.get('content')
    if isinstance(c,list):
        for b in c:
            if isinstance(b,dict) and b.get('type')=='tool_use' and 'Nimalar yangi' in json.dumps(b.get('input',{})):
                cmd=b['input']['command']
s=cmd.split("<<'EOF'\n",1)[1].split("\nEOF\n",1)[0]
s=s.replace("sprite=sprite.replace('</svg>\\n','',1) if sprite.rstrip().endswith('</svg>') else sprite\n","")
open('gen_site.py','w').write(s)
print(len(s))