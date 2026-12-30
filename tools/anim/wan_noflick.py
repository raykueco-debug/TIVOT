"""tivot_wan.py 同參數，但不做整體對色（遠→近的鏡頭人物佔比變很多，對第 1 格會把膚色拉歪）。"""
import runpy,sys,re
s=open('tivot_wan.py',encoding='utf-8').read()
s=s.replace("arrs = deflicker(arrs)","pass",1)
exec(compile(s,'tivot_wan.py','exec'),{'__name__':'__main__','__file__':__import__('os').path.abspath('tivot_wan.py')})
