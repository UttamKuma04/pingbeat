// The longer part of each comparison. Prices and features come from competitors.js, so when
// something there changes, read the matching entry here too.
export const DETAILS = {
  uptimerobot: [
    ['Is PingBEAT a good UptimeRobot alternative?', 'For ten sites or fewer, yes. Both check every five minutes for free. UptimeRobot covers 50 on its free plan, so with a long list you’d run out of room here.'],
    ['Where the messages go', 'This is the biggest difference on the free plans. PingBEAT sends to Slack, Discord and webhooks as well as email at no cost. UptimeRobot keeps those for paying customers, but it can also text or phone you, which PingBEAT can’t do at any price.'],
    ['When a site is up but slow', 'UptimeRobot looks at your site from outside. PingBEAT does that too, and with a small library in your app it also times the requests your visitors make, so you can see which page is dragging.'],
    ['Checking from other countries', 'UptimeRobot can check from several places. PingBEAT checks from one. If your visitors are spread across the world, that matters.'],
  ],
  pingdom: [
    ['Is PingBEAT a good Pingdom alternative?', 'It is if you use Pingdom only to hear when a site goes down. Pingdom has no free plan, and starts at about $16 a month for 10 checks. Ten checks here cost nothing, though they run every five minutes and not every minute.'],
    ['What you’d give up', 'Checks from around the world, texts, scripted journeys through your site, and figures from real visitors’ browsers. If you open those reports every week, keep Pingdom. If you can’t remember the last time you did, you may be paying for something you don’t use.'],
    ['Page speed or request speed', 'They measure different things. Pingdom times how a page feels in a browser, with its pictures and scripts. PingBEAT times how long your server took to answer each request. The first helps you slim down a page, and the second helps you find a slow query.'],
    ['Moving across', 'There’s no importer, so you’d type your addresses in again. With ten or fewer that takes a few minutes. Run the two side by side for a week before you cancel anything.'],
  ],
  'better-stack': [
    ['Is PingBEAT a good Better Stack alternative?', 'It can be for one person or a small team. Better Stack is built around being on call, with rotas and phone calls that move on to the next person. PingBEAT sends one message to one place and leaves the rest to you.'],
    ['What it costs as you grow', 'Both are free for 10 monitors. After that, Better Stack charges for each person on call, at around $29 a month. PingBEAT has no paid plan, which also means there’s nothing to move up to when ten isn’t enough.'],
    ['How soon you hear', 'Better Stack checks every three minutes on its free plan and every 30 seconds on paid ones. PingBEAT’s shortest gap is five minutes.'],
    ['After the outage', 'Both keep a record of what failed and for how long. Better Stack can put your logs beside it, so you can read what the app was saying at that moment. PingBEAT shows which requests were slow or failing, but doesn’t collect logs.'],
  ],
  statuscake: [
    ['Is PingBEAT a good StatusCake alternative?', 'The free plans are close enough that you could pick either. Both watch 10 sites every five minutes. The choice comes down to what else you’d like to have watched.'],
    ['What StatusCake adds', 'It checks page speed, and it warns you before a domain name runs out, which PingBEAT doesn’t do. It can also check from several countries and send texts on paid plans.'],
    ['What PingBEAT adds', 'A look inside your app. Add a small library and you can see how long each address takes for real visitors, and how often it fails. From outside, one slow answer in twenty is easy to miss.'],
    ['Certificates', 'Both read your certificate’s expiry date. PingBEAT shows a warning in the app for the last 14 days and sends a message only if the certificate runs out.'],
  ],
  site24x7: [
    ['Is PingBEAT a good Site24x7 alternative?', 'Only for the website part. Site24x7 also covers servers, networks and cloud accounts, and PingBEAT does none of that. If you came for the website checks and find the rest in your way, PingBEAT is much smaller.'],
    ['Getting started', 'With PingBEAT, you paste in an address and choose where messages go. Site24x7 has far more to set up, because there’s far more it can do. That’s fair for a team that looks after systems all day, and a lot for someone with two websites.'],
    ['Price', 'Site24x7 has a free plan for websites, and paid plans start at $9 a month, which is low for what you get. PingBEAT is free and stays small, with 10 monitors and 5 apps.'],
    ['Reach', 'Site24x7 checks from many countries. PingBEAT checks from one place, so it can’t tell you that your site is unreachable only in one part of the world.'],
  ],
  checkly: [
    ['Is PingBEAT a good Checkly alternative?', 'It is if you don’t need the scripts. Checkly’s strength is opening a real browser and working through your site the way a person would. PingBEAT asks for one address and looks at the answer.'],
    ['What a simple check misses', 'A shop can load perfectly while its payment button does nothing. PingBEAT would call that shop up. Checkly could press the button and tell you. If a broken step would cost you money, that’s worth the work.'],
    ['What a script costs you', 'Scripts need looking after. When you move a button or reword a label, the script can fail while the site is fine. An address with a phrase to look for seldom needs touching.'],
    ['Using both', 'They sit well together. Use Checkly for the one or two journeys that earn your money, and PingBEAT for the other addresses, the status page and the timing of real requests.'],
  ],
  freshping: [
    ['Is PingBEAT a good Freshping alternative?', 'It is for ten sites or fewer. It’s free, it sends messages by email, Slack, Discord or webhook, and it has public status pages. The main thing you’d notice is the gap between checks, which is five minutes here and was one minute there.'],
    ['Setting up again', 'Make a list of the addresses you had. For each one, add a monitor, choose where messages go, and add a phrase to look for if the page has an obvious one. Ten monitors take about a quarter of an hour.'],
    ['Your old status page', 'Any links you still have to a Freshping status page need replacing. Make a new one here, then change the link in your footer, your help pages and any saved replies.'],
    ['If ten isn’t enough', 'UptimeRobot’s free plan covers 50 monitors, and Hyperping’s covers 20. We’d send you there before we’d tell you to squeeze your list.'],
  ],
  hyperping: [
    ['Is PingBEAT a good Hyperping alternative?', 'They’re alike in many ways: simple checks, a tidy status page, and a free plan with checks every five minutes. Hyperping’s covers 20 monitors and PingBEAT’s covers 10.'],
    ['Where Hyperping goes further', 'On paid plans it checks every 30 seconds, phones people and runs on-call rotas. It also checks from several countries and can click through a page. If you expect to need any of that, start there and save yourself a move.'],
    ['Where PingBEAT goes further', 'It looks inside your app as well. With a small library added, it shows how long each address takes for real visitors and how often it fails, next to the checks from outside.'],
    ['Choosing between them', 'Ask what you’d do if the site were up but slow. If you’d want to know which page and how slow, choose PingBEAT. If you’d mainly want someone woken up, choose Hyperping.'],
  ],
  signoz: [
    ['Is PingBEAT a good SigNoz alternative?', 'Only if SigNoz is more than you need. SigNoz follows one request through every service it touches and keeps the logs and metrics beside it. PingBEAT records how long each request took and whether it failed, and stops there.'],
    ['What SigNoz can’t see', 'It learns about your app from your app. If the server is off or the domain points to the wrong place, nothing arrives, and silence is easy to miss. PingBEAT knocks from outside, so silence is exactly what it reports.'],
    ['The work involved', 'SigNoz needs somewhere to live and somebody to look after it, or its cloud from $49 a month. PingBEAT’s library is one file, and the checks need nothing installed at all.'],
    ['Using both', 'PingBEAT tells you that something is wrong and roughly where. SigNoz tells you why. If you already run SigNoz, adding outside checks and a status page fills the gap.'],
  ],
  sentry: [
    ['Is PingBEAT a good Sentry alternative?', 'No, and you probably want both. Sentry shows you the error, the line it came from and the release that brought it in. PingBEAT doesn’t read your code. It tells you whether the site answers and how fast.'],
    ['The moment Sentry goes quiet', 'Sentry relies on your app being alive to report a problem. If the server has stopped, there’s no error to send. A check from outside is the thing that notices.'],
    ['Sentry has uptime checks too', 'It does, every minute, with one address included. If you have a single site and already use Sentry, that may be all you need. With more addresses, PingBEAT covers ten for free.'],
    ['When something fails', 'In practice you’d get PingBEAT’s message first, saying that the site is answering with an error. Then you’d open Sentry to find out which one.'],
  ],
  netdata: [
    ['Is PingBEAT a good Netdata alternative?', 'They look at opposite ends. Netdata sits on your server and watches the machine, second by second. PingBEAT sits outside and watches what a visitor would get. Neither does the other’s job.'],
    ['When the server is fine and the site isn’t', 'A certificate can run out, a domain can point to the wrong place, or the app can answer every request with an error, all while memory and disks look perfect. Only a check from outside catches those.'],
    ['When the site is fine and the server isn’t', 'A disk that will be full by Thursday doesn’t show up in a check today. Netdata sees that coming. PingBEAT would tell you on Thursday.'],
    ['If you don’t run your own server', 'On shared hosting or a site builder there’s nowhere to install Netdata. PingBEAT needs only the address.'],
  ],
  datadog: [
    ['Is PingBEAT a good Datadog alternative?', 'For a small site, yes. For a large system, no. Datadog brings metrics, traces, logs and checks from every part of a business into one place, and PingBEAT covers two small pieces of that: is it up, and how fast does it answer?'],
    ['Knowing what you’ll pay', 'Datadog prices each part separately, with servers from $15 a month each and checks charged by the run. Costs can climb as you add things. PingBEAT has no paid plan, so the bill is always nothing, and so is the room to grow beyond 10 monitors.'],
    ['Time to first answer', 'With PingBEAT, you paste in an address and the first result is there within minutes. Datadog repays the time you put into it, but you do have to put it in.'],
    ['Starting small', 'You can begin with outside checks and a status page, and move to something bigger when you have a question that PingBEAT can’t answer. By then you’ll know what you’re paying for.'],
  ],
}
