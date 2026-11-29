"""Build the claude.ai preview page: docs/index.html without the doctype/html/
head/body wrapper (the preview adds its own), written to the given path.

  python3 tools/build-preview.py <scratchpad>/city-boys-record-book.html
"""
import re, sys, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
s = open(os.path.join(ROOT, 'docs', 'index.html')).read()
s = s[s.index('<title>'):]
s = re.sub(r'</head>\s*<body[^>]*>', '', s, count=1)
s = re.sub(r'\s*</body>\s*</html>\s*$', '\n', s)
open(sys.argv[1], 'w').write(s)
print('Preview page written to', sys.argv[1])
