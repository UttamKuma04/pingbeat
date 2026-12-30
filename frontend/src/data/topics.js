// The pages about one part of PingBEAT each, for people who arrive looking for just that.
export const TOPICS = {
  'free-uptime-monitoring': {
    link: 'Uptime monitoring',
    title: 'Free uptime monitoring for 10 websites | PingBEAT',
    description: 'PingBEAT opens your website every 5 minutes and messages you when it stops answering. Free for 10 addresses, with no card and no paid plan.',
    h1: 'Free uptime monitoring for up to 10 sites.',
    intro: 'Give PingBEAT an address. It opens the page every five minutes, day and night, and messages you if the page doesn’t come back the way it should.',
    stepsTitle: 'Set up in three steps',
    steps: [
      ['Paste an address', 'Start with the page you’d least like to lose. Often that’s the one where people pay or sign in, not the front page.'],
      ['Say what “working” means', 'Usually that’s a normal answer within 30 seconds. You can also ask for a phrase that should be on the page, or set a limit on how long it may take.'],
      ['Choose where the message goes', 'Turn on email, or paste in an address from Slack, Discord or your own webhook. You get one message when it goes down and one when it’s back.'],
    ],
    sections: [
      ['What it catches', [
        'A server that has stopped. A page that answers with an error. A site so slow that people give up. A certificate that has run out, so browsers show a warning in place of your shop.',
        'It also catches the quieter kind of fault, where the page loads but the part that matters is missing. Ask for a phrase like “Add to basket”, and if it isn’t there, the check fails.',
      ]],
      ['How long before you know', [
        'The shortest gap between checks is five minutes, so a fault is noticed within about five minutes and the message goes straight after. If your business loses real money in five minutes, a paid tool that checks every 30 seconds is worth having.',
        'One missed check is enough to message you. That means you hear sooner, and once in a while it’s a hiccup that has already passed.',
      ]],
      ['What you can look back on', [
        'Every check is kept for 30 days, and every finished outage for 180, with the reason and how long it lasted. You can download a monitor’s checks as a spreadsheet, which helps when you’re asking a hosting company for an explanation.',
      ]],
    ],
    limits: ['Checks run from one place, so a fault that only affects another country won’t show.', 'There are no texts or phone calls.', 'Ten addresses is the most you can watch.'],
    faq: [
      ['Is it really free?', 'Yes. There’s no paid plan and we don’t ask for a card. The limit is 10 monitors and 5 apps.'],
      ['Will the checks slow my site down?', 'No. One check is one visit, and there are at most twelve an hour for each address.'],
      ['Will the checks show up in my visitor numbers?', 'Not in tools that count visitors inside the browser, because a check doesn’t run your page’s scripts. In your server’s own log they appear as “PingBEAT Monitor”, so you can filter them out.'],
      ['Can I pause it while I’m deploying?', 'Yes. Set a time for planned work. Checks stop, no messages go out, and that time doesn’t count against your uptime.'],
    ],
  },
  'api-monitoring': {
    link: 'API monitoring',
    title: 'API monitoring: status, content and speed | PingBEAT',
    description: 'Check an API with your own method, headers and body. PingBEAT messages you when the status is wrong, a phrase is missing or the answer is too slow.',
    h1: 'Know when your API gives the wrong answer.',
    intro: 'An API can be running and still be no use to anyone. PingBEAT sends it a real request, looks at what comes back, and messages you when it isn’t what you expect.',
    stepsTitle: 'What a check can do',
    steps: [
      ['Send the request you choose', 'GET, POST, PUT, DELETE or HEAD, with your own headers and body.'],
      ['Look at the answer', 'Expect a certain status, such as 200 or 401. Look for a phrase in the body, such as "status":"ok".'],
      ['Time it', 'Set a limit in milliseconds. An answer that arrives too late counts as a failure.'],
    ],
    sections: [
      ['What to point it at', [
        'The most useful target is a small address made for the purpose, often called /health. Have it do one real thing, like reading a row from the database, and answer with an error if that fails. Then a single check covers the app and what it depends on.',
        'After that, add the one or two addresses your customers rely on most. Checking an address that needs signing in and expecting a 401 is a simple way to know that the lock is still on the door.',
      ]],
      ['Take care with requests that change things', [
        'A check repeats every five minutes. If it creates an order, you’ll have 288 of them by tomorrow. Use addresses that only read, or a test account where the extra records do no harm.',
        'Headers you add are saved with the monitor so that they can be sent each time. If a key is needed, make one just for this that can read and do nothing else.',
      ]],
      ['The requests in between', [
        'A check every five minutes tells you the API is there. It can’t tell you how it treats everyone else. For that, add a small library to your app, and PingBEAT records how long each real request takes and how often it fails.',
        'You see the slowest addresses first, so you know where to start.',
      ]],
    ],
    more: ['/apm/doc', 'How to time the requests in your own app'],
    limits: ['A check is one request. It can’t sign in first and then use the result in a second request.', 'It looks for a phrase and doesn’t compare the whole answer with a schema.', 'Checks run from one place, every five minutes at most.'],
    faq: [
      ['Can it check an API that needs a key?', 'Yes. Add the key as a header. Use one that can only read.'],
      ['Can it check an API that isn’t on the public internet?', 'No. The address has to be reachable from outside.'],
      ['What does the message say?', 'Which monitor failed and why, for example that it answered 503 when you expected 200, or that it took too long.'],
      ['How many can I check?', 'Ten addresses on a free account, and there’s no paid plan. Websites and APIs count the same.'],
    ],
  },
  'ssl-certificate-monitoring': {
    link: 'Certificate monitoring',
    title: 'SSL certificate expiry monitoring, free | PingBEAT',
    description: 'PingBEAT reads your certificate’s expiry date on every check, warns you in the app for the last 14 days, and messages you if it runs out.',
    h1: 'Don’t find out about your certificate from a customer.',
    intro: 'When a certificate runs out, browsers put a full-page warning in front of your site. PingBEAT reads the expiry date every time it checks, so the date is never a surprise.',
    stepsTitle: 'How it works',
    steps: [
      ['Add your address', 'If it starts with https, the certificate is checked too. There’s nothing extra to switch on.'],
      ['See the days left', 'Each monitor shows when its certificate ends and who issued it.'],
      ['Get a warning', 'For the last 14 days, the monitor carries a warning in the app. If the certificate does run out, the check fails and you get the usual message.'],
    ],
    sections: [
      ['Why automatic renewal isn’t the whole answer', [
        'Most certificates renew themselves now, and most of the time that works. When it stops, it stops quietly. A domain moves, a setting changes, a scheduled job is lost with an old server, and nothing looks wrong until the last day.',
        'Another common one is that the new certificate is there, but the web server is still using the old one because nobody restarted it. Reading the date from outside, as a visitor’s browser does, catches both.',
      ]],
      ['What visitors see', [
        'They see a page saying your site may be unsafe, with a button to go back. Most people press it. Apps that use your API stop as well, because they refuse the connection.',
      ]],
      ['If yours is about to end', [
        'Find out what issues it. The monitor shows the name. If renewal is meant to be automatic, run it by hand and read the error, which usually names the problem. Then reload the web server, and check that the days left have gone up.',
      ]],
    ],
    limits: ['The 14-day warning shows in the app. It isn’t sent as a message.', 'It reads the date and the issuer. It doesn’t grade your security settings.', 'It doesn’t watch when your domain name itself runs out.'],
    faq: [
      ['Is it free?', 'Yes, for up to 10 addresses. It’s part of the ordinary check.'],
      ['How often is the certificate read?', 'On every check, which can be as often as every five minutes.'],
      ['Do subdomains need their own monitor?', 'Yes, if they have their own certificate. Add each address you care about.'],
      ['Does it work with any issuer?', 'Yes. It reads the certificate your server hands out, whoever issued it.'],
    ],
  },
  'status-page': {
    link: 'Status pages',
    title: 'Free public status page from live checks | PingBEAT',
    description: 'Show customers what’s working now and how the last month went. The page updates itself from PingBEAT’s checks, and it’s free.',
    h1: 'A status page that keeps itself up to date.',
    intro: 'When something breaks, people want to know that you know. Pick what to show, share the link, and the page follows the same checks you see.',
    stepsTitle: 'Set up in three steps',
    steps: [
      ['Add your monitors', 'Your website, your API, whatever your customers would notice.'],
      ['Pick what to show', 'Give the page a name and choose which monitors go on it. Everything else stays private.'],
      ['Share the link', 'Put it in your footer, your help pages and your email signature, before you need it.'],
    ],
    sections: [
      ['What people see', [
        'At the top is one plain sentence saying whether everything is working. Below it is each service, with its name and address, its state now and how the last month went, day by day.',
        'You don’t write anything during an outage. The page changes when a check fails and changes back when it passes, while you get on with fixing it.',
      ]],
      ['Fewer “is it down?” emails', [
        'People ask because they can’t tell whether the problem is yours or theirs. A page that answers in a second saves them the email and saves you the reply. It only works if they know it exists, so link to it from the places they already look.',
      ]],
      ['What to put on it', [
        'Use names your customers would use. “Checkout” means something to them, and “prod-api-2” doesn’t. Three to six lines is plenty. Leave out internal tools. The page shows each monitor’s address as well as its name, and a red mark beside something nobody uses only worries people.',
      ]],
    ],
    limits: ['The page lives at a pingbeat.in address. You can’t use your own domain.', 'You can’t post written updates on it.', 'Visitors can’t subscribe to changes by email.'],
    faq: [
      ['Is it free?', 'Yes. There’s no paid plan.'],
      ['Can I keep a page private while I set it up?', 'Yes. A private page can’t be opened by anyone else until you make it public.'],
      ['Do you track the people who visit my status page?', 'We don’t load Google Analytics there or ask your visitors about cookies.'],
      ['Can I show uptime somewhere else?', 'Yes. Anything on a public page also has a small badge that you can put in a README or a footer.'],
    ],
  },
}
