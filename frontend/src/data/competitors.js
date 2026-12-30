// The other tools we compare with, used by the list at /compare and by each
// /compare/pingbeat-vs-:slug page. `has` lists keys of NEEDS below. Prices are the
// lowest advertised when paying yearly. Everything was last looked up in the month given by CHECKED: update both together.
export const CHECKED = 'December 2026'

export const NEEDS = {
  free: 'Free to start',
  selfHost: 'Runs on your own server',
  requests: 'Times requests inside your app',
  statusPage: 'Public status page',
  phone: 'Texts or phone calls',
  places: 'Checks from several countries',
  browser: 'Clicks through pages in a real browser',
}

export const PINGBEAT = {
  name: 'PingBEAT',
  cost: 'Free, up to 10 monitors here. No paid plan.',
  fastest: 'Every 5 minutes',
  has: ['free', 'selfHost', 'requests', 'statusPage'],
}

export const COMPETITORS = {
  uptimerobot: {
    name: 'UptimeRobot',
    what: 'The well-known free uptime checker',
    description: 'UptimeRobot has been checking websites for years, and its free plan covers 50 of them.',
    cost: 'Free for 50 monitors. Paid plans from $12 a month.',
    fastest: 'Every 5 minutes free, 60 seconds or less paid',
    has: ['free', 'statusPage', 'phone', 'places'],
    them: [
      'You have more than 10 sites and don’t want to run anything yourself.',
      'You want a text or a phone call when something breaks.',
      'You need a check more than once every five minutes, and you’ll pay for it.',
    ],
    us: [
      'You want Slack, Discord or webhook messages without paying. Their free plan leaves those out.',
      'You also want to know which pages of your own app are slow.',
      'You’d rather keep the records on a server you own.',
    ],
    verdict: 'For a long list of sites that just need a yes or no, UptimeRobot’s free plan is hard to beat. Come here if you want to know why something failed and how fast your app answers.',
  },
  pingdom: {
    name: 'Pingdom',
    what: 'Long-established website monitoring',
    description: 'Pingdom, from SolarWinds, checks sites from around the world and can measure what real visitors experience.',
    cost: 'From about $16 a month for 10 checks. No free plan.',
    fastest: 'Every minute',
    has: ['statusPage', 'phone', 'places', 'browser'],
    them: [
      'You need to know how a page feels to visitors in different countries.',
      'You want to test a whole journey, like signing in and paying.',
      'Your company needs a supplier with a contract behind it.',
    ],
    us: [
      'You don’t want another monthly bill.',
      'Ten checks at five-minute intervals is plenty.',
      'You want slow requests in your app and outages in one place.',
    ],
    verdict: 'Pingdom sees more, from more places, and charges for it. If you mostly need to hear that your site is down, you can do that here for nothing.',
  },
  'better-stack': {
    name: 'Better Stack',
    what: 'Uptime, on-call and logs together',
    description: 'Better Stack pairs uptime checks with on-call rotas, incident handling and log storage.',
    cost: 'Free for 10 monitors. Around $29 a month for each person on call.',
    fastest: 'Every 3 minutes free, 30 seconds paid',
    has: ['free', 'requests', 'statusPage', 'phone', 'places', 'browser'],
    them: [
      'Several people take turns being on call.',
      'You want it to phone somebody, then phone somebody else if they don’t pick up.',
      'You want your application’s logs in the same place.',
    ],
    us: [
      'It’s just you, or a small team that shares a channel.',
      'You want to run the whole thing yourself.',
      'You don’t want to pay for each person.',
    ],
    verdict: 'If you have an on-call rota, use Better Stack. If a message in Slack is enough, PingBEAT does that without a bill.',
  },
  statuscake: {
    name: 'StatusCake',
    what: 'Website checks of many kinds',
    description: 'StatusCake checks uptime, page speed, certificates and domain names.',
    cost: 'Free for 10 monitors. Paid plans from about $20 a month.',
    fastest: 'Every 5 minutes free, 1 minute or less paid',
    has: ['free', 'statusPage', 'phone', 'places'],
    them: [
      'You look after domain names and want to hear before one lapses.',
      'You want page speed tests alongside uptime.',
      'You have a hundred sites to watch.',
    ],
    us: [
      'You want to time requests inside your own app.',
      'You want to run it on your own server.',
    ],
    verdict: 'On the free plans the two are close: ten sites, every five minutes. StatusCake adds more kinds of check. PingBEAT adds a look inside your app.',
  },
  site24x7: {
    name: 'Site24x7',
    what: 'A large suite for whole IT teams',
    description: 'Site24x7, from Zoho, watches websites, servers, networks and cloud accounts.',
    cost: 'A free plan for websites. Paid plans from $9 a month.',
    fastest: 'Every minute on paid plans',
    has: ['free', 'requests', 'statusPage', 'phone', 'places', 'browser'],
    them: [
      'You need servers, networks and websites in one console.',
      'You already use other Zoho products.',
      'You want checks from many countries at a low price.',
    ],
    us: [
      'You only care about a handful of sites and one or two apps.',
      'You want something you can learn in an afternoon.',
      'You want to run it yourself.',
    ],
    verdict: 'Site24x7 does far more. That’s the reason to choose it, and also the reason not to.',
  },
  checkly: {
    name: 'Checkly',
    what: 'Checks written as code',
    description: 'Checkly runs scripts against your site in a real browser, and keeps those scripts next to your code.',
    cost: 'Free for 10 monitors. Paid plans from $24 a month.',
    fastest: 'Every 2 minutes free, faster paid',
    has: ['free', 'statusPage', 'phone', 'places', 'browser'],
    them: [
      'You need to know that signing up or paying still works, step by step.',
      'You want checks reviewed and released with your code.',
      'You’re happy writing scripts.',
    ],
    us: [
      'You want to paste in an address and be done.',
      'You want to time every real request as well.',
      'You want to run it yourself.',
    ],
    verdict: 'Checkly tests journeys. PingBEAT tests addresses. If a broken checkout button would cost you, Checkly is worth the scripting.',
  },
  freshping: {
    name: 'Freshping',
    what: 'Closed in March 2026',
    closed: true,
    description: 'Freshping was a free uptime checker from Freshworks. It closed on 6 March 2026.',
    us: [
      'You had ten sites or fewer. That’s our limit here.',
      'Checks every five minutes are often enough. Freshping’s ran every minute.',
      'You’d like to be able to run your own copy, so that nobody can close it on you.',
    ],
    verdict: 'You’ll need to type your addresses in again, because there’s no importer. If you had more than ten, look at UptimeRobot’s free plan.',
    has: [],
  },
  hyperping: {
    name: 'Hyperping',
    what: 'Tidy uptime checks and status pages',
    description: 'Hyperping covers uptime checks, status pages and on-call in one neat product.',
    cost: 'Free for 20 monitors. Paid plans from $24 a month.',
    fastest: 'Every 5 minutes free, 30 seconds paid',
    has: ['free', 'statusPage', 'phone', 'places', 'browser'],
    them: [
      'You want a check every 30 seconds.',
      'You want phone calls and an on-call rota.',
      'You have between 10 and 20 sites and want to stay on a free plan.',
    ],
    us: [
      'You want to time requests inside your own app.',
      'You want to run it on your own server.',
    ],
    verdict: 'The closest to PingBEAT in spirit. Hyperping checks faster and from more places. PingBEAT looks inside your app, and you can host it.',
  },
  signoz: {
    name: 'SigNoz',
    what: 'Open-source tracing, metrics and logs',
    description: 'SigNoz follows a request through every service it touches, and stores your metrics and logs beside it.',
    cost: 'Free if you run it. Their cloud starts at $49 a month.',
    fastest: 'It listens to your app rather than visiting it',
    has: ['free', 'selfHost', 'requests'],
    them: [
      'You have several services and need to see which one was slow.',
      'You want your logs and metrics in there too.',
      'You have someone to look after it.',
    ],
    us: [
      'You want to know the site is up, seen from outside.',
      'You want a status page for customers.',
      'You want something small.',
    ],
    verdict: 'They answer different questions. SigNoz tells you why a request was slow. PingBEAT tells you the site is down. Plenty of teams would want both.',
  },
  sentry: {
    name: 'Sentry',
    what: 'Catches errors in your code',
    description: 'Sentry records the errors your code throws, with the line that threw them.',
    cost: 'Free for one person. Team plans from $26 a month.',
    fastest: 'Every minute, with one address included',
    has: ['free', 'selfHost', 'requests'],
    them: [
      'You need the exact line of code that broke.',
      'You want errors from people’s browsers and phones.',
      'You want to know which release caused it.',
    ],
    us: [
      'You have more than one address to watch and don’t want to pay for each.',
      'You want a status page for customers.',
      'You need to hear when the site is so broken it can’t report an error.',
    ],
    verdict: 'Keep Sentry for errors. It can’t hear from an app that isn’t running at all, and that’s the moment PingBEAT is for.',
  },
  netdata: {
    name: 'Netdata',
    what: 'Second-by-second server health',
    description: 'Netdata sits on your servers and charts memory, disks and everything else, every second.',
    cost: 'Free for up to 5 servers. Then from $7 a month for each.',
    fastest: 'Every second, from the server itself',
    has: ['free', 'selfHost', 'requests'],
    them: [
      'You run your own servers and need to see what they’re doing.',
      'You want to be warned that a disk is filling up.',
      'You want detail down to the second.',
    ],
    us: [
      'You care about the website more than the machine under it.',
      'You want a status page for customers.',
      'You don’t want to install anything on a server.',
    ],
    verdict: 'Netdata watches the machine. PingBEAT watches what your visitors see. A healthy server can still serve a broken page.',
  },
  datadog: {
    name: 'Datadog',
    what: 'Everything, for large teams',
    description: 'Datadog collects metrics, traces, logs and checks from every part of a large system.',
    cost: 'Each part is priced separately. Servers from $15 a month each.',
    fastest: 'Every minute or less, charged by the run',
    has: ['requests', 'statusPage', 'phone', 'places', 'browser'],
    them: [
      'You run many services and need them all in one view.',
      'You have people whose job is to look after monitoring.',
      'You need formal compliance and support.',
    ],
    us: [
      'You have a few sites and an app or two.',
      'You want to know what it will cost next month. Here, nothing.',
      'You want to run it yourself.',
    ],
    verdict: 'If you need Datadog, you probably know already. If you’re only there for uptime checks, it’s a lot of tool to pay for.',
  },
}
