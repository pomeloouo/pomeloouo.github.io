"""組出 pomlo.html：head.html＋page.css＋body.html。標題、描述、robots 都改 head.html。"""
r=lambda f:open(f,encoding='utf-8').read()
out=r('head.html')+r('page.css')+'</style>\n<script src="assets/analytics.js" defer></script>\n</head>\n'+r('body.html')
open('../pomlo.html','w',encoding='utf-8',newline='\n').write(out); print(len(out))
