"""How every email from PingBEAT looks, and the words they share.

`write` builds the plain text and the HTML from the same parts, so the two
can't drift apart, and escapes everything that goes into the HTML.
"""
import re
from http import HTTPStatus

from django.conf import settings
from django.utils.html import escape, urlize

SUPPORT = 'support@pingbeat.in'

GOOD, BAD, SLOW, PLAIN = '#0e9a6e', '#d93a1a', '#c77700', '#10211b'

P = 'margin:0 0 16px;font-size:16px;line-height:25px;color:#33443d'


def one_line(text):
    """For subjects, which can't hold line breaks."""
    return ' '.join(str(text).split())


def when(moment):
    return f'{moment.day} {moment:%B %Y, %H:%M} UTC'


def span(seconds):
    """How long, in its two biggest units: "1 hour 5 minutes"."""
    seconds = max(0, int(seconds))
    if seconds < 60:
        return 'less than a minute'
    said = []
    for size, unit in ((86400, 'day'), (3600, 'hour'), (60, 'minute')):
        count, seconds = divmod(seconds, size)
        if count:
            said.append(f'{count} {unit}{"" if count == 1 else "s"}')
        elif said:
            break
    return ' '.join(said[:2])


def every(seconds):
    if seconds < 60:
        return f'every {seconds} seconds'
    return 'every ' + re.sub(r'^1 (?=\w+$)', '', span(seconds))


def _status(code):
    try:
        return f'{code} ({HTTPStatus(int(code)).phrase})'
    except ValueError:
        return code


# The website says the same things in frontend/src/utils/reason.js.
_REASONS = [
    (r'^Not a public address', lambda m: 'Its address is on a private network, which we can’t check'),
    (r'^Status code assertion failed: expected (\d+), got (\d+)', lambda m: f'It answered {_status(m[2])} instead of {_status(m[1])}'),
    (r"^Keyword assertion failed: '([\s\S]*)' not found", lambda m: f'The page didn’t contain “{m[1]}”'),
    (r'^Response time assertion failed: took ([\d.]+)ms, max allowed (\d+)ms',
     lambda m: f'It took {float(m[1]):,.0f} ms, over your limit of {int(m[2]):,} ms'),
    (r'timed out', lambda m: 'It didn’t answer in time'),
    (r'NameResolution|getaddrinfo|Name or service not known|nodename nor servname', lambda m: 'Its domain name couldn’t be found (DNS)'),
    (r'refused', lambda m: 'The server refused the connection'),
    (r'certificate|SSLError', lambda m: 'There’s a problem with its SSL certificate'),
    (r'ConnectionPool|Connection aborted|RemoteDisconnected|Max retries', lambda m: 'The server couldn’t be reached'),
]


def reason(error):
    """Why a check failed. The checker often records a raw connection error."""
    for pattern, say in _REASONS:
        match = re.search(pattern, error or '', re.I)
        if match:
            return say(match)
    return error or 'The check failed without saying why'


def frame(inside, why, colour=PLAIN):
    """The page around an email. `inside` and `why` are HTML.

    Tables and inline styles because that's what Outlook and Gmail follow. Few
    links and nothing hidden, because spam filters count both.
    """
    return f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<meta name="color-scheme" content="light">
<title>PingBEAT</title>
</head>
<body style="margin:0;padding:0;background:#edf2ef">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#edf2ef;font-family:Arial,Helvetica,sans-serif">
<tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;text-align:left">
<tr><td style="padding:0 0 20px"><img src="{settings.SITE_URL}/logo.png" alt="PingBEAT" width="140" height="32" style="display:block;border:0"></td></tr>
<tr><td style="background:#ffffff;border:1px solid #cfd9d3;border-top:4px solid {colour};padding:32px 28px 16px">
{inside}
</td></tr>
<tr><td style="padding:20px 4px;font-size:13px;line-height:20px;color:#46574f">
{why}<br>
PingBEAT &nbsp;·&nbsp; <a href="mailto:{SUPPORT}" style="color:#46574f">{SUPPORT}</a>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>"""


def write(hello, heading, intro, button, why, facts=(), steps=(), after=(), turn_off=None, colour=PLAIN, signed=False, code=None):
    """Returns (text, html).

    `facts` are (label, value) and `steps` (title, sentence). `button` and
    `turn_off` are (label, path on the site), and `button` can be None.
    """
    label, path = button or ('', '')
    url = settings.SITE_URL + path

    text = [hello, *intro]
    if code:
        text.append(code)
    if facts:
        text.append('\n'.join(f'{name}: {value}' for name, value in facts))
    if steps:
        text.append('\n\n'.join(f'{n}. {title}\n   {body}' for n, (title, body) in enumerate(steps, 1)))
    text += [*([f'{label}: {url}'] if button else []), *after]
    if signed:
        text.append('Regards,\nThe PingBEAT team')
    foot = why + (f'\n{turn_off[0]}: {settings.SITE_URL}{turn_off[1]}' if turn_off else '')
    text.append(f'--\n{foot}\nHelp: {SUPPORT}')

    def paragraphs(lines):
        return ''.join(f'<p style="{P}">{urlize(escape(line))}</p>\n' for line in lines)

    html = [f'<h1 style="margin:0 0 20px;font-size:24px;line-height:31px;color:#10211b">{escape(heading)}</h1>\n', paragraphs([hello, *intro])]
    if code:
        html.append(f'<p style="margin:8px 0 24px;font-size:34px;line-height:42px;font-weight:bold;letter-spacing:6px;color:#10211b">{escape(code)}</p>\n')
    if facts:
        cell = 'padding:11px 0;border-top:1px solid #cfd9d3;font-size:15px;line-height:22px;vertical-align:top'
        html.append('<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;border-bottom:1px solid #cfd9d3">\n' + ''.join(
            f'<tr><td width="88" style="{cell};padding-right:12px;color:#46574f">{escape(name)}</td>'
            f'<td style="{cell};color:#10211b;word-break:break-word">{escape(value)}</td></tr>\n'
            for name, value in facts
        ) + '</table>\n')
    for n, (title, body) in enumerate(steps, 1):
        html.append(f'<p style="{P}"><strong style="color:#10211b">{n}. {escape(title)}</strong><br>{escape(body)}</p>\n')
    if button:
        html.append(
            '<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px"><tr><td style="background:#10211b;border-radius:4px">'
            f'<a href="{escape(url)}" style="display:inline-block;padding:13px 22px;font-size:16px;font-weight:bold;color:#ffffff;text-decoration:none">{escape(label)}</a>'
            '</td></tr></table>\n'
        )
    html.append(paragraphs(after))
    if signed:
        html.append(f'<p style="{P}">Regards,<br>The PingBEAT team</p>\n')
    foot = escape(why) + (f' <a href="{escape(settings.SITE_URL + turn_off[1])}" style="color:#46574f">{escape(turn_off[0])}</a>' if turn_off else '')
    return '\n\n'.join(text) + '\n', frame(''.join(html), foot, colour)
