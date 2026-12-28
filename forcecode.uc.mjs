// GENERATED FILE [PROD] — Do not edit directly. Edit files in src/ and run "npm run build" or "npm run build:debug".
// Forcecode Sine Mod for Zen Browser / Firefox

(function ForcecodeSineMod() {
  "use strict";

  const __FORCECODE_DEBUG_BUILD__ = false;
  const __FORCECODE_TELEMETRY_FRAME_URI__ = "data:application/javascript;charset=utf-8,%2F**%0A%20*%20Forcecode%20content%20telemetry%20frame%20script%20(loaded%20into%20social%20tabs%20via%20browser.messageManager.loadFrameScript).%0A%20*%20Uses%20a%20frame%20script%20instead%20of%20a%20runtime%20JSWindowActor%20because%20Zen%2FGecko%20Fission%20blocks%20runtime-registered%0A%20*%20actors%20from%20attaching%20to%20webIsolated%20content%20processes.%0A%20*%2F%0A(function%20ForcecodeTelemetryFrame()%20%7B%0A%20%20%22use%20strict%22%3B%0A%0A%20%20%2F%2F%20Support%20clean%20hot-reload%20by%20tearing%20down%20any%20previous%20instance%20in%20this%20frame%20global%0A%20%20const%20frameGlobal%20%3D%20this%3B%0A%20%20if%20(typeof%20frameGlobal.__forcecodeTelemetryCleanup%20%3D%3D%3D%20%22function%22)%20%7B%0A%20%20%20%20try%20%7B%0A%20%20%20%20%20%20frameGlobal.__forcecodeTelemetryCleanup()%3B%0A%20%20%20%20%7D%20catch%20%7B%7D%0A%20%20%7D%0A%0A%20%20let%20cleanedUp%20%3D%20false%3B%0A%0A%20%20const%20SOCIAL_DOMAINS%20%3D%20%5B%0A%20%20%20%20%22facebook.com%22%2C%0A%20%20%20%20%22instagram.com%22%2C%0A%20%20%20%20%22x.com%22%2C%0A%20%20%20%20%22twitter.com%22%2C%0A%20%20%20%20%22threads.net%22%2C%0A%20%20%20%20%22threads.com%22%2C%0A%20%20%5D%3B%0A%20%20const%20REEL_PATH_RE%20%3D%20%2F%5E%5C%2F(%3F%3Areels%3F%7Cwatch)(%3F%3A%5C%2F%7C%24)%2Fi%3B%0A%20%20const%20SCROLL_WINDOW_MS%20%3D%2015_000%3B%0A%20%20const%20REEL_SWITCH_WINDOW_MS%20%3D%2060_000%3B%0A%20%20const%20CHAT_TYPING_WINDOW_MS%20%3D%2015_000%3B%0A%20%20const%20FLICK_DEBOUNCE_MS%20%3D%20900%3B%0A%0A%20%20let%20lastScrollY%20%3D%200%3B%0A%20%20let%20lastHref%20%3D%20%22%22%3B%0A%20%20let%20lastPath%20%3D%20%22%22%3B%0A%20%20let%20pendingScrollPx%20%3D%200%3B%0A%20%20let%20scrollBuckets%20%3D%20%5B%5D%3B%20%2F%2F%20%7B%20ts%2C%20px%20%7D%0A%20%20let%20reelSwitchTimestamps%20%3D%20%5B%5D%3B%0A%20%20let%20lastFlickAtMs%20%3D%200%3B%0A%20%20let%20lastChatInputAtMs%20%3D%200%3B%0A%20%20const%20containerScrollTops%20%3D%20new%20WeakMap()%3B%0A%0A%20%20function%20isSocialHost(hostname)%20%7B%0A%20%20%20%20if%20(!hostname)%20return%20false%3B%0A%20%20%20%20const%20h%20%3D%20hostname.toLowerCase().replace(%2F%5C.%24%2F%2C%20%22%22)%3B%0A%20%20%20%20return%20SOCIAL_DOMAINS.some((d)%20%3D%3E%20h%20%3D%3D%3D%20d%20%7C%7C%20h.endsWith(%22.%22%20%2B%20d))%3B%0A%20%20%7D%0A%0A%20%20function%20getWin()%20%7B%0A%20%20%20%20try%20%7B%0A%20%20%20%20%20%20if%20(cleanedUp%20%7C%7C%20typeof%20content%20%3D%3D%3D%20%22undefined%22%20%7C%7C%20!content)%20return%20null%3B%0A%20%20%20%20%20%20if%20(typeof%20Components%20!%3D%3D%20%22undefined%22%20%26%26%20Components.utils%3F.isDeadWrapper%3F.(content))%20%7B%0A%20%20%20%20%20%20%20%20return%20null%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20return%20content%3B%0A%20%20%20%20%7D%20catch%20%7B%0A%20%20%20%20%20%20return%20null%3B%0A%20%20%20%20%7D%0A%20%20%7D%0A%0A%20%20function%20isReelPage(win)%20%7B%0A%20%20%20%20try%20%7B%0A%20%20%20%20%20%20return%20REEL_PATH_RE.test(String(win%3F.location%3F.pathname%20%7C%7C%20%22%22))%3B%0A%20%20%20%20%7D%20catch%20%7B%0A%20%20%20%20%20%20return%20false%3B%0A%20%20%20%20%7D%0A%20%20%7D%0A%0A%20%20function%20looksLikeChatInput(target)%20%7B%0A%20%20%20%20try%20%7B%0A%20%20%20%20%20%20let%20el%20%3D%20target%3B%0A%20%20%20%20%20%20if%20(!el%20%7C%7C%20el.nodeType%20!%3D%3D%201)%20return%20false%3B%0A%20%20%20%20%20%20const%20isEditable%20%3D%0A%20%20%20%20%20%20%20%20el.isContentEditable%20%7C%7C%0A%20%20%20%20%20%20%20%20el.tagName%20%3D%3D%3D%20%22TEXTAREA%22%20%7C%7C%0A%20%20%20%20%20%20%20%20el.tagName%20%3D%3D%3D%20%22INPUT%22%20%7C%7C%0A%20%20%20%20%20%20%20%20el.getAttribute%3F.(%22role%22)%20%3D%3D%3D%20%22textbox%22%3B%0A%20%20%20%20%20%20if%20(!isEditable)%20return%20false%3B%0A%0A%20%20%20%20%20%20%2F%2F%20Walk%20up%20ancestors%20looking%20for%20Messenger%20%2F%20DM%20%2F%20Chat%20dock%20hints%0A%20%20%20%20%20%20let%20depth%20%3D%200%3B%0A%20%20%20%20%20%20while%20(el%20%26%26%20depth%20%3C%2014)%20%7B%0A%20%20%20%20%20%20%20%20const%20aria%20%3D%20String(el.getAttribute%3F.(%22aria-label%22)%20%7C%7C%20%22%22).toLowerCase()%3B%0A%20%20%20%20%20%20%20%20const%20pagelet%20%3D%20String(el.getAttribute%3F.(%22data-pagelet%22)%20%7C%7C%20%22%22).toLowerCase()%3B%0A%20%20%20%20%20%20%20%20const%20role%20%3D%20String(el.getAttribute%3F.(%22role%22)%20%7C%7C%20%22%22).toLowerCase()%3B%0A%20%20%20%20%20%20%20%20if%20(%0A%20%20%20%20%20%20%20%20%20%20aria.includes(%22messenger%22)%20%7C%7C%0A%20%20%20%20%20%20%20%20%20%20aria.includes(%22message%22)%20%7C%7C%0A%20%20%20%20%20%20%20%20%20%20aria.includes(%22chat%22)%20%7C%7C%0A%20%20%20%20%20%20%20%20%20%20pagelet.includes(%22chat%22)%20%7C%7C%0A%20%20%20%20%20%20%20%20%20%20pagelet.includes(%22mwchat%22)%20%7C%7C%0A%20%20%20%20%20%20%20%20%20%20(role%20%3D%3D%3D%20%22complementary%22%20%26%26%20aria.includes(%22chat%22))%0A%20%20%20%20%20%20%20%20)%20%7B%0A%20%20%20%20%20%20%20%20%20%20return%20true%3B%0A%20%20%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%20%20el%20%3D%20el.parentElement%3B%0A%20%20%20%20%20%20%20%20depth%2B%2B%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20return%20false%3B%0A%20%20%20%20%7D%20catch%20%7B%0A%20%20%20%20%20%20return%20false%3B%0A%20%20%20%20%7D%0A%20%20%7D%0A%0A%20%20function%20recordScroll(deltaPx)%20%7B%0A%20%20%20%20const%20clean%20%3D%20Math.abs(Number(deltaPx%20%7C%7C%200))%3B%0A%20%20%20%20if%20(clean%20%3C%201%20%7C%7C%20clean%20%3E%2020000)%20return%3B%0A%20%20%20%20const%20now%20%3D%20Date.now()%3B%0A%20%20%20%20pendingScrollPx%20%2B%3D%20clean%3B%0A%20%20%20%20scrollBuckets.push(%7B%20ts%3A%20now%2C%20px%3A%20clean%20%7D)%3B%0A%20%20%7D%0A%0A%20%20function%20recordReelSwitch(now%20%3D%20Date.now())%20%7B%0A%20%20%20%20if%20(now%20-%20lastFlickAtMs%20%3C%20FLICK_DEBOUNCE_MS)%20return%3B%0A%20%20%20%20lastFlickAtMs%20%3D%20now%3B%0A%20%20%20%20reelSwitchTimestamps.push(now)%3B%0A%20%20%7D%0A%0A%20%20function%20onScroll(event)%20%7B%0A%20%20%20%20try%20%7B%0A%20%20%20%20%20%20const%20win%20%3D%20getWin()%3B%0A%20%20%20%20%20%20if%20(!win%20%7C%7C%20!isSocialHost(win.location%3F.hostname))%20return%3B%0A%0A%20%20%20%20%20%20const%20target%20%3D%20event.target%3B%0A%20%20%20%20%20%20%2F%2F%20Main%20document%20%2F%20window%20scroll%0A%20%20%20%20%20%20if%20(%0A%20%20%20%20%20%20%20%20target%20%3D%3D%3D%20win%20%7C%7C%0A%20%20%20%20%20%20%20%20target%20%3D%3D%3D%20win.document%20%7C%7C%0A%20%20%20%20%20%20%20%20target%20%3D%3D%3D%20win.document%3F.documentElement%20%7C%7C%0A%20%20%20%20%20%20%20%20target%20%3D%3D%3D%20win.document%3F.body%0A%20%20%20%20%20%20)%20%7B%0A%20%20%20%20%20%20%20%20const%20curY%20%3D%20Number(win.scrollY%20%7C%7C%200)%3B%0A%20%20%20%20%20%20%20%20const%20delta%20%3D%20Math.abs(curY%20-%20lastScrollY)%3B%0A%20%20%20%20%20%20%20%20lastScrollY%20%3D%20curY%3B%0A%20%20%20%20%20%20%20%20if%20(delta%20%3E%200)%20%7B%0A%20%20%20%20%20%20%20%20%20%20recordScroll(delta)%3B%0A%20%20%20%20%20%20%20%20%20%20if%20(isReelPage(win)%20%26%26%20delta%20%3E%3D%20win.innerHeight%20*%200.45)%20%7B%0A%20%20%20%20%20%20%20%20%20%20%20%20recordReelSwitch()%3B%0A%20%20%20%20%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%20%20return%3B%0A%20%20%20%20%20%20%7D%0A%0A%20%20%20%20%20%20%2F%2F%20Large%20inner%20feed%20scroll%20container%20(e.g.%20Instagram%20%2F%20X%20custom%20scroller)%20%E2%80%94%20ignore%20small%20floating%20chat%20popups!%0A%20%20%20%20%20%20if%20(target%20%26%26%20target.nodeType%20%3D%3D%3D%201)%20%7B%0A%20%20%20%20%20%20%20%20const%20w%20%3D%20Number(target.clientWidth%20%7C%7C%200)%3B%0A%20%20%20%20%20%20%20%20const%20h%20%3D%20Number(target.clientHeight%20%7C%7C%200)%3B%0A%20%20%20%20%20%20%20%20if%20(w%20%3C%20win.innerWidth%20*%200.5%20%7C%7C%20h%20%3C%20win.innerHeight%20*%200.5)%20%7B%0A%20%20%20%20%20%20%20%20%20%20return%3B%0A%20%20%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%20%20const%20curTop%20%3D%20Number(target.scrollTop%20%7C%7C%200)%3B%0A%20%20%20%20%20%20%20%20const%20prevTop%20%3D%20containerScrollTops.get(target)%3B%0A%20%20%20%20%20%20%20%20containerScrollTops.set(target%2C%20curTop)%3B%0A%20%20%20%20%20%20%20%20if%20(prevTop%20!%3D%3D%20undefined)%20%7B%0A%20%20%20%20%20%20%20%20%20%20const%20delta%20%3D%20Math.abs(curTop%20-%20prevTop)%3B%0A%20%20%20%20%20%20%20%20%20%20if%20(delta%20%3E%200)%20%7B%0A%20%20%20%20%20%20%20%20%20%20%20%20recordScroll(delta)%3B%0A%20%20%20%20%20%20%20%20%20%20%20%20if%20(isReelPage(win)%20%26%26%20delta%20%3E%3D%20win.innerHeight%20*%200.45)%20%7B%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20recordReelSwitch()%3B%0A%20%20%20%20%20%20%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%7D%20catch%20%7B%7D%0A%20%20%7D%0A%0A%20%20function%20onWheel(event)%20%7B%0A%20%20%20%20try%20%7B%0A%20%20%20%20%20%20const%20win%20%3D%20getWin()%3B%0A%20%20%20%20%20%20if%20(!win%20%7C%7C%20!isSocialHost(win.location%3F.hostname))%20return%3B%0A%20%20%20%20%20%20if%20(!isReelPage(win))%20return%3B%0A%20%20%20%20%20%20if%20(Math.abs(Number(event.deltaY%20%7C%7C%200))%20%3E%3D%2060)%20%7B%0A%20%20%20%20%20%20%20%20recordReelSwitch()%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%7D%20catch%20%7B%7D%0A%20%20%7D%0A%0A%20%20function%20onKeyDown(event)%20%7B%0A%20%20%20%20try%20%7B%0A%20%20%20%20%20%20const%20win%20%3D%20getWin()%3B%0A%20%20%20%20%20%20if%20(!win%20%7C%7C%20!isSocialHost(win.location%3F.hostname))%20return%3B%0A%0A%20%20%20%20%20%20if%20(looksLikeChatInput(event.target))%20%7B%0A%20%20%20%20%20%20%20%20lastChatInputAtMs%20%3D%20Date.now()%3B%0A%20%20%20%20%20%20%20%20return%3B%0A%20%20%20%20%20%20%7D%0A%0A%20%20%20%20%20%20if%20(!isReelPage(win))%20return%3B%0A%20%20%20%20%20%20const%20active%20%3D%20win.document%3F.activeElement%3B%0A%20%20%20%20%20%20if%20(%0A%20%20%20%20%20%20%20%20active%20%26%26%0A%20%20%20%20%20%20%20%20(active.tagName%20%3D%3D%3D%20%22INPUT%22%20%7C%7C%0A%20%20%20%20%20%20%20%20%20%20active.tagName%20%3D%3D%3D%20%22TEXTAREA%22%20%7C%7C%0A%20%20%20%20%20%20%20%20%20%20active.isContentEditable)%0A%20%20%20%20%20%20)%20%7B%0A%20%20%20%20%20%20%20%20return%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20if%20(%0A%20%20%20%20%20%20%20%20event.key%20%3D%3D%3D%20%22ArrowDown%22%20%7C%7C%0A%20%20%20%20%20%20%20%20event.key%20%3D%3D%3D%20%22ArrowUp%22%20%7C%7C%0A%20%20%20%20%20%20%20%20event.key%20%3D%3D%3D%20%22j%22%20%7C%7C%0A%20%20%20%20%20%20%20%20event.key%20%3D%3D%3D%20%22k%22%0A%20%20%20%20%20%20)%20%7B%0A%20%20%20%20%20%20%20%20recordReelSwitch()%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%7D%20catch%20%7B%7D%0A%20%20%7D%0A%0A%20%20function%20onInput(event)%20%7B%0A%20%20%20%20try%20%7B%0A%20%20%20%20%20%20const%20win%20%3D%20getWin()%3B%0A%20%20%20%20%20%20if%20(!win%20%7C%7C%20!isSocialHost(win.location%3F.hostname))%20return%3B%0A%20%20%20%20%20%20if%20(looksLikeChatInput(event.target))%20%7B%0A%20%20%20%20%20%20%20%20lastChatInputAtMs%20%3D%20Date.now()%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%7D%20catch%20%7B%7D%0A%20%20%7D%0A%0A%20%20function%20flush()%20%7B%0A%20%20%20%20try%20%7B%0A%20%20%20%20%20%20const%20win%20%3D%20getWin()%3B%0A%20%20%20%20%20%20if%20(!win%20%7C%7C%20!win.location%20%7C%7C%20!isSocialHost(win.location.hostname))%20return%3B%0A%0A%20%20%20%20%20%20const%20now%20%3D%20Date.now()%3B%0A%20%20%20%20%20%20const%20curHref%20%3D%20String(win.location.href%20%7C%7C%20%22%22)%3B%0A%20%20%20%20%20%20const%20curPath%20%3D%20String(win.location.pathname%20%7C%7C%20%22%22)%3B%0A%0A%20%20%20%20%20%20%2F%2F%20Reset%20scroll%20baseline%20when%20navigating%20to%20a%20new%20page%0A%20%20%20%20%20%20if%20(curHref%20!%3D%3D%20lastHref)%20%7B%0A%20%20%20%20%20%20%20%20const%20wasReel%20%3D%20REEL_PATH_RE.test(lastPath)%3B%0A%20%20%20%20%20%20%20%20const%20nowReel%20%3D%20REEL_PATH_RE.test(curPath)%3B%0A%20%20%20%20%20%20%20%20lastHref%20%3D%20curHref%3B%0A%20%20%20%20%20%20%20%20lastPath%20%3D%20curPath%3B%0A%20%20%20%20%20%20%20%20lastScrollY%20%3D%20Number(win.scrollY%20%7C%7C%200)%3B%0A%20%20%20%20%20%20%20%20if%20(wasReel%20%26%26%20nowReel)%20%7B%0A%20%20%20%20%20%20%20%20%20%20recordReelSwitch(now)%3B%0A%20%20%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%7D%0A%0A%20%20%20%20%20%20scrollBuckets%20%3D%20scrollBuckets.filter((b)%20%3D%3E%20now%20-%20b.ts%20%3C%3D%20SCROLL_WINDOW_MS)%3B%0A%20%20%20%20%20%20reelSwitchTimestamps%20%3D%20reelSwitchTimestamps.filter(%0A%20%20%20%20%20%20%20%20(ts)%20%3D%3E%20now%20-%20ts%20%3C%3D%20REEL_SWITCH_WINDOW_MS%0A%20%20%20%20%20%20)%3B%0A%0A%20%20%20%20%20%20const%20recentScrollPx15s%20%3D%20Math.round(%0A%20%20%20%20%20%20%20%20scrollBuckets.reduce((sum%2C%20b)%20%3D%3E%20sum%20%2B%20b.px%2C%200)%0A%20%20%20%20%20%20)%3B%0A%20%20%20%20%20%20const%20scrollDeltaPx%20%3D%20Math.round(pendingScrollPx)%3B%0A%20%20%20%20%20%20pendingScrollPx%20%3D%200%3B%0A%0A%20%20%20%20%20%20const%20isChatTyping%20%3D%0A%20%20%20%20%20%20%20%20now%20-%20lastChatInputAtMs%20%3C%3D%20CHAT_TYPING_WINDOW_MS%20%26%26%20recentScrollPx15s%20%3C%20150%3B%0A%0A%20%20%20%20%20%20sendAsyncMessage(%22Forcecode%3ATelemetry%22%2C%20%7B%0A%20%20%20%20%20%20%20%20scrollDeltaPx%2C%0A%20%20%20%20%20%20%20%20recentScrollPx15s%2C%0A%20%20%20%20%20%20%20%20reelSwitches60s%3A%20reelSwitchTimestamps.length%2C%0A%20%20%20%20%20%20%20%20isChatTyping%2C%0A%20%20%20%20%20%20%20%20url%3A%20curHref%2C%0A%20%20%20%20%20%20%20%20ts%3A%20now%2C%0A%20%20%20%20%20%20%7D)%3B%0A%20%20%20%20%7D%20catch%20%7B%7D%0A%20%20%7D%0A%0A%20%20addEventListener(%22scroll%22%2C%20onScroll%2C%20true)%3B%0A%20%20addEventListener(%22wheel%22%2C%20onWheel%2C%20true)%3B%0A%20%20addEventListener(%22keydown%22%2C%20onKeyDown%2C%20true)%3B%0A%20%20addEventListener(%22input%22%2C%20onInput%2C%20true)%3B%0A%0A%20%20%2F%2F%20Use%20nsITimer%20so%20the%201Hz%20pulse%20survives%20navigations%20inside%20this%20tab's%20content%20process%0A%20%20let%20timer%20%3D%20null%3B%0A%20%20try%20%7B%0A%20%20%20%20const%20_Cc%20%3D%20typeof%20Cc%20!%3D%3D%20%22undefined%22%20%3F%20Cc%20%3A%20Components.classes%3B%0A%20%20%20%20const%20_Ci%20%3D%20typeof%20Ci%20!%3D%3D%20%22undefined%22%20%3F%20Ci%20%3A%20Components.interfaces%3B%0A%20%20%20%20timer%20%3D%20_Cc%5B%22%40mozilla.org%2Ftimer%3B1%22%5D.createInstance(_Ci.nsITimer)%3B%0A%20%20%20%20timer.initWithCallback(%7B%20notify%3A%20flush%20%7D%2C%201000%2C%20_Ci.nsITimer.TYPE_REPEATING_SLACK)%3B%0A%20%20%7D%20catch%20%7B%0A%20%20%20%20timer%20%3D%20null%3B%0A%20%20%7D%0A%0A%20%20%2F%2F%20Send%20an%20immediate%20pulse%20right%20away%20so%20second%201%20already%20has%20telemetry%20(0px%20scroll%20-%3E%200.35x!)%0A%20%20flush()%3B%0A%0A%20%20const%20stopListener%20%3D%20()%20%3D%3E%20cleanup()%3B%0A%20%20addMessageListener(%22Forcecode%3AStopTelemetry%22%2C%20stopListener)%3B%0A%0A%20%20function%20onUnload(event)%20%7B%0A%20%20%20%20%2F%2F%20Only%20tear%20down%20when%20the%20frame%20script%20global%20itself%20unloads%2C%20not%20on%20document%20navigations%2Freloads%0A%20%20%20%20if%20(event%20%26%26%20event.target%20!%3D%3D%20frameGlobal)%20return%3B%0A%20%20%20%20cleanup()%3B%0A%20%20%7D%0A%0A%20%20function%20cleanup()%20%7B%0A%20%20%20%20if%20(cleanedUp)%20return%3B%0A%20%20%20%20cleanedUp%20%3D%20true%3B%0A%20%20%20%20if%20(timer)%20%7B%0A%20%20%20%20%20%20try%20%7B%0A%20%20%20%20%20%20%20%20timer.cancel()%3B%0A%20%20%20%20%20%20%7D%20catch%20%7B%7D%0A%20%20%20%20%20%20timer%20%3D%20null%3B%0A%20%20%20%20%7D%0A%20%20%20%20try%20%7B%0A%20%20%20%20%20%20removeEventListener(%22scroll%22%2C%20onScroll%2C%20true)%3B%0A%20%20%20%20%20%20removeEventListener(%22wheel%22%2C%20onWheel%2C%20true)%3B%0A%20%20%20%20%20%20removeEventListener(%22keydown%22%2C%20onKeyDown%2C%20true)%3B%0A%20%20%20%20%20%20removeEventListener(%22input%22%2C%20onInput%2C%20true)%3B%0A%20%20%20%20%20%20removeEventListener(%22unload%22%2C%20onUnload%2C%20false)%3B%0A%20%20%20%20%20%20removeMessageListener(%22Forcecode%3AStopTelemetry%22%2C%20stopListener)%3B%0A%20%20%20%20%7D%20catch%20%7B%7D%0A%20%20%20%20if%20(frameGlobal.__forcecodeTelemetryCleanup%20%3D%3D%3D%20cleanup)%20%7B%0A%20%20%20%20%20%20try%20%7B%0A%20%20%20%20%20%20%20%20delete%20frameGlobal.__forcecodeTelemetryCleanup%3B%0A%20%20%20%20%20%20%7D%20catch%20%7B%7D%0A%20%20%20%20%7D%0A%20%20%7D%0A%0A%20%20addEventListener(%22unload%22%2C%20onUnload%2C%20false)%3B%0A%20%20frameGlobal.__forcecodeTelemetryCleanup%20%3D%20cleanup%3B%0A%7D).call(this)%3B%0A%2F%2F%23%20sourceURL%3Dforcecode-telemetry-frame.js%0A";
  const __FORCECODE_CF_CAPTURE_FRAME_URI__ = "data:application/javascript;charset=utf-8,%2F**%0A%20*%20Forcecode%20Codeforces%20frame%20script%20(loaded%20into%20both%20normal%20codeforces.com%20tabs%20and%0A%20*%20Forcecode's%20embedded%20Codeforces%20%3Cbrowser%3E).%0A%20*%201.%20Injects%20the%20Zen-native%20transparent%20Codeforces%20stylesheet%20via%20windowUtils.loadSheet(USER_SHEET)%0A%20*%20%20%20%20(immune%20to%20CSP%20and%20works%20reliably%20in%20Zen's%20webIsolated%20Fission%20processes).%0A%20*%202.%20Passively%20captures%20.problem-statement%20HTML%20once%20loaded%20so%20%22Open%20in%20VS%20Code%22%20can%20send%0A%20*%20%20%20%20parsed%20sample%20test%20cases%20to%20CPH.%0A%20*%20Never%20interacts%20with%20or%20attempts%20to%20bypass%20Cloudflare.%0A%20*%2F%0A(function%20ForcecodeCfCaptureFrame()%20%7B%0A%20%20%22use%20strict%22%3B%0A%0A%20%20const%20frameGlobal%20%3D%20this%3B%0A%20%20if%20(typeof%20frameGlobal.__forcecodeCfCaptureCleanup%20%3D%3D%3D%20%22function%22)%20%7B%0A%20%20%20%20try%20%7B%0A%20%20%20%20%20%20frameGlobal.__forcecodeCfCaptureCleanup()%3B%0A%20%20%20%20%7D%20catch%20%7B%7D%0A%20%20%7D%0A%0A%20%20let%20cleanedUp%20%3D%20false%3B%0A%20%20let%20lastSentKey%20%3D%20%22%22%3B%0A%20%20let%20retryTimer%20%3D%20null%3B%0A%20%20const%20styledWindows%20%3D%20new%20WeakSet()%3B%0A%20%20let%20lastStyledWin%20%3D%20null%3B%0A%20%20let%20cachedSheetUri%20%3D%20null%3B%0A%0A%20%20const%20CF_EMBED_CSS%20%3D%20%60%0A%20%20%20%20html%3Ahas(%23body)%2C%0A%20%20%20%20html%3Ahas(%23body)%20body%2C%0A%20%20%20%20%23body%2C%0A%20%20%20%20%23body%20%23pageContent%2C%0A%20%20%20%20%23body%20%23sidebar%2C%0A%20%20%20%20%23body%20%23footer%2C%0A%20%20%20%20%23body%20.roundbox%2C%0A%20%20%20%20%23body%20.sidebox%2C%0A%20%20%20%20%23body%20.second-level-menu%2C%0A%20%20%20%20%23body%20.datatable%2C%0A%20%20%20%20%23body%20.datatable%20%3E%20div%2C%0A%20%20%20%20%23body%20.problem-statement%2C%0A%20%20%20%20%23body%20.ttypography%20%7B%0A%20%20%20%20%20%20background%3A%20transparent%20!important%3B%0A%20%20%20%20%20%20background-color%3A%20transparent%20!important%3B%0A%20%20%20%20%20%20background-image%3A%20none%20!important%3B%0A%20%20%20%20%7D%0A%0A%20%20%20%20%2F*%20Strip%20Codeforces%20LavaLamp%20%26%20roundbox%20white%20corner%20sprites%20*%2F%0A%20%20%20%20%23body%20.second-level-menu-list%20li.backLava%2C%0A%20%20%20%20%23body%20.second-level-menu-list%20li.backLava%20div%2C%0A%20%20%20%20%23body%20.leftLava%2C%0A%20%20%20%20%23body%20.rightLava%2C%0A%20%20%20%20%23body%20.bottomLava%2C%0A%20%20%20%20%23body%20.roundbox-lt%2C%0A%20%20%20%20%23body%20.roundbox-rt%2C%0A%20%20%20%20%23body%20.roundbox-lb%2C%0A%20%20%20%20%23body%20.roundbox-rb%2C%0A%20%20%20%20%23body%20.lt%2C%0A%20%20%20%20%23body%20.rt%2C%0A%20%20%20%20%23body%20.lb%2C%0A%20%20%20%20%23body%20.rb%20%7B%0A%20%20%20%20%20%20background-image%3A%20none%20!important%3B%0A%20%20%20%20%20%20background-color%3A%20transparent%20!important%3B%0A%20%20%20%20%7D%0A%0A%20%20%20%20%23body%20.second-level-menu-list%20li.backLava%20%7B%0A%20%20%20%20%20%20border-radius%3A%206px%20!important%3B%0A%20%20%20%20%7D%0A%0A%20%20%20%20%2F*%20Zero-Jump%20Fixed%20Top%20Pop-Out%20(%23header%20%2B%20.menu-box)%20with%2072px%20Hover%20Cushion%20%26%20450ms%20Grace%20Delay%20*%2F%0A%20%20%20%20%23body%20%7B%0A%20%20%20%20%20%20padding-top%3A%2018px%20!important%3B%0A%20%20%20%20%7D%0A%0A%20%20%20%20%23body%3A%3Abefore%20%7B%0A%20%20%20%20%20%20content%3A%20%22%22%20!important%3B%0A%20%20%20%20%20%20position%3A%20fixed%20!important%3B%0A%20%20%20%20%20%20top%3A%205px%20!important%3B%0A%20%20%20%20%20%20left%3A%2050%25%20!important%3B%0A%20%20%20%20%20%20transform%3A%20translateX(-50%25)%20!important%3B%0A%20%20%20%20%20%20width%3A%2044px%20!important%3B%0A%20%20%20%20%20%20height%3A%203px%20!important%3B%0A%20%20%20%20%20%20border-radius%3A%20999px%20!important%3B%0A%20%20%20%20%20%20z-index%3A%209997%20!important%3B%0A%20%20%20%20%20%20pointer-events%3A%20none%20!important%3B%0A%20%20%20%20%20%20opacity%3A%200.45%20!important%3B%0A%20%20%20%20%20%20transition%3A%20opacity%20150ms%20ease%20!important%3B%0A%20%20%20%20%7D%0A%0A%20%20%20%20%23body%3Ahas(%23header%3Ahover%2C%20%23header%3Afocus-within%2C%20.menu-box%3Ahover%2C%20.menu-box%3Afocus-within)%3A%3Abefore%20%7B%0A%20%20%20%20%20%20opacity%3A%200%20!important%3B%0A%20%20%20%20%7D%0A%0A%20%20%20%20%23body%20%23header%20%7B%0A%20%20%20%20%20%20position%3A%20fixed%20!important%3B%0A%20%20%20%20%20%20top%3A%200%20!important%3B%0A%20%20%20%20%20%20left%3A%200%20!important%3B%0A%20%20%20%20%20%20right%3A%200%20!important%3B%0A%20%20%20%20%20%20height%3A%2066px%20!important%3B%0A%20%20%20%20%20%20margin%3A%200%20!important%3B%0A%20%20%20%20%20%20padding%3A%206px%2020px%20!important%3B%0A%20%20%20%20%20%20box-sizing%3A%20border-box%20!important%3B%0A%20%20%20%20%20%20z-index%3A%209999%20!important%3B%0A%20%20%20%20%20%20transform%3A%20translateY(-50px)%20!important%3B%0A%20%20%20%20%20%20opacity%3A%200%20!important%3B%0A%20%20%20%20%20%20pointer-events%3A%20auto%20!important%3B%0A%20%20%20%20%20%20backdrop-filter%3A%20blur(14px)%20saturate(135%25)%20!important%3B%0A%20%20%20%20%20%20transition%3A%20transform%20200ms%20ease%20450ms%2C%20opacity%20180ms%20ease%20450ms%20!important%3B%0A%20%20%20%20%7D%0A%0A%20%20%20%20%23body%20.menu-box%20%7B%0A%20%20%20%20%20%20position%3A%20fixed%20!important%3B%0A%20%20%20%20%20%20top%3A%2066px%20!important%3B%0A%20%20%20%20%20%20left%3A%200%20!important%3B%0A%20%20%20%20%20%20right%3A%200%20!important%3B%0A%20%20%20%20%20%20margin%3A%200%20!important%3B%0A%20%20%20%20%20%20padding%3A%204px%2020px%20!important%3B%0A%20%20%20%20%20%20box-sizing%3A%20border-box%20!important%3B%0A%20%20%20%20%20%20border-radius%3A%200%200%2010px%2010px%20!important%3B%0A%20%20%20%20%20%20border-top%3A%200%20!important%3B%0A%20%20%20%20%20%20border-left%3A%200%20!important%3B%0A%20%20%20%20%20%20border-right%3A%200%20!important%3B%0A%20%20%20%20%20%20z-index%3A%209998%20!important%3B%0A%20%20%20%20%20%20transform%3A%20translateY(-14px)%20!important%3B%0A%20%20%20%20%20%20opacity%3A%200%20!important%3B%0A%20%20%20%20%20%20visibility%3A%20hidden%20!important%3B%0A%20%20%20%20%20%20pointer-events%3A%20auto%20!important%3B%0A%20%20%20%20%20%20backdrop-filter%3A%20blur(14px)%20saturate(135%25)%20!important%3B%0A%20%20%20%20%20%20transition%3A%20transform%20200ms%20ease%20450ms%2C%20opacity%20180ms%20ease%20450ms%2C%20visibility%200s%20linear%20650ms%20!important%3B%0A%20%20%20%20%7D%0A%0A%20%20%20%20%23body%20%23header%3A%3Aafter%20%7B%0A%20%20%20%20%20%20content%3A%20%22%22%20!important%3B%0A%20%20%20%20%20%20position%3A%20absolute%20!important%3B%0A%20%20%20%20%20%20left%3A%200%20!important%3B%0A%20%20%20%20%20%20right%3A%200%20!important%3B%0A%20%20%20%20%20%20top%3A%20100%25%20!important%3B%0A%20%20%20%20%20%20height%3A%2016px%20!important%3B%0A%20%20%20%20%20%20background%3A%20transparent%20!important%3B%0A%20%20%20%20%20%20visibility%3A%20hidden%20!important%3B%0A%20%20%20%20%20%20pointer-events%3A%20auto%20!important%3B%0A%20%20%20%20%20%20transition%3A%20visibility%200s%20linear%20650ms%20!important%3B%0A%20%20%20%20%7D%0A%0A%20%20%20%20%23body%20.menu-box%3A%3Aafter%20%7B%0A%20%20%20%20%20%20content%3A%20%22%22%20!important%3B%0A%20%20%20%20%20%20position%3A%20absolute%20!important%3B%0A%20%20%20%20%20%20left%3A%200%20!important%3B%0A%20%20%20%20%20%20right%3A%200%20!important%3B%0A%20%20%20%20%20%20top%3A%20100%25%20!important%3B%0A%20%20%20%20%20%20height%3A%2072px%20!important%3B%0A%20%20%20%20%20%20background%3A%20transparent%20!important%3B%0A%20%20%20%20%20%20visibility%3A%20hidden%20!important%3B%0A%20%20%20%20%20%20pointer-events%3A%20auto%20!important%3B%0A%20%20%20%20%20%20transition%3A%20visibility%200s%20linear%20650ms%20!important%3B%0A%20%20%20%20%7D%0A%0A%20%20%20%20%23body%3Ahas(%23header%3Ahover%2C%20%23header%3Afocus-within%2C%20.menu-box%3Ahover%2C%20.menu-box%3Afocus-within)%20%23header%2C%0A%20%20%20%20%23body%3Ahas(%23header%3Ahover%2C%20%23header%3Afocus-within%2C%20.menu-box%3Ahover%2C%20.menu-box%3Afocus-within)%20.menu-box%20%7B%0A%20%20%20%20%20%20transform%3A%20translateY(0)%20!important%3B%0A%20%20%20%20%20%20opacity%3A%201%20!important%3B%0A%20%20%20%20%20%20visibility%3A%20visible%20!important%3B%0A%20%20%20%20%20%20pointer-events%3A%20auto%20!important%3B%0A%20%20%20%20%20%20transition%3A%20transform%20170ms%20ease%200ms%2C%20opacity%20150ms%20ease%200ms%2C%20visibility%200s%20linear%200ms%20!important%3B%0A%20%20%20%20%7D%0A%0A%20%20%20%20%23body%3Ahas(%23header%3Ahover%2C%20%23header%3Afocus-within%2C%20.menu-box%3Ahover%2C%20.menu-box%3Afocus-within)%20%23header%3A%3Aafter%2C%0A%20%20%20%20%23body%3Ahas(%23header%3Ahover%2C%20%23header%3Afocus-within%2C%20.menu-box%3Ahover%2C%20.menu-box%3Afocus-within)%20.menu-box%3A%3Aafter%20%7B%0A%20%20%20%20%20%20visibility%3A%20visible%20!important%3B%0A%20%20%20%20%20%20transition%3A%20visibility%200s%20linear%200ms%20!important%3B%0A%20%20%20%20%7D%0A%0A%20%20%20%20%2F*%20Quiet%20hover-reveal%20for%20sub-nav%20and%20sidebar%3B%20hide%20footer%20*%2F%0A%20%20%20%20%23body%20.second-level-menu%20%7B%0A%20%20%20%20%20%20opacity%3A%200.18%20!important%3B%0A%20%20%20%20%20%20transition%3A%20opacity%20180ms%20ease%20200ms%20!important%3B%0A%20%20%20%20%7D%0A%0A%20%20%20%20%23body%20.second-level-menu%3Ahover%2C%0A%20%20%20%20%23body%20.second-level-menu%3Afocus-within%20%7B%0A%20%20%20%20%20%20opacity%3A%201%20!important%3B%0A%20%20%20%20%20%20transition%3A%20opacity%20150ms%20ease%200ms%20!important%3B%0A%20%20%20%20%7D%0A%0A%20%20%20%20%23body%20%23sidebar%20%7B%0A%20%20%20%20%20%20opacity%3A%200.1%20!important%3B%0A%20%20%20%20%20%20transition%3A%20opacity%20200ms%20ease%20300ms%20!important%3B%0A%20%20%20%20%7D%0A%0A%20%20%20%20%23body%20%23sidebar%3Ahover%2C%0A%20%20%20%20%23body%20%23sidebar%3Afocus-within%20%7B%0A%20%20%20%20%20%20opacity%3A%201%20!important%3B%0A%20%20%20%20%20%20transition%3A%20opacity%20150ms%20ease%200ms%20!important%3B%0A%20%20%20%20%7D%0A%0A%20%20%20%20%23body%20%23footer%20%7B%0A%20%20%20%20%20%20display%3A%20none%20!important%3B%0A%20%20%20%20%7D%0A%0A%20%20%20%20%23body%20.problem-statement%20.sample-tests%20.sample-test%20.input%2C%0A%20%20%20%20%23body%20.problem-statement%20.sample-tests%20.sample-test%20.output%20%7B%0A%20%20%20%20%20%20border-radius%3A%207px%20!important%3B%0A%20%20%20%20%20%20overflow%3A%20hidden%20!important%3B%0A%20%20%20%20%20%20margin-bottom%3A%2010px%20!important%3B%0A%20%20%20%20%7D%0A%0A%20%20%20%20%40media%20(prefers-color-scheme%3A%20dark)%20%7B%0A%20%20%20%20%20%20%23body%3A%3Abefore%20%7B%0A%20%20%20%20%20%20%20%20background%3A%20rgba(244%2C%20244%2C%20246%2C%200.4)%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20%23header%2C%0A%20%20%20%20%20%20%23body%20.menu-box%20%7B%0A%20%20%20%20%20%20%20%20background-color%3A%20rgba(20%2C%2020%2C%2024%2C%200.86)%20!important%3B%0A%20%20%20%20%20%20%20%20border-bottom%3A%201px%20solid%20rgba(255%2C%20255%2C%20255%2C%200.14)%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20%23header%20%7B%0A%20%20%20%20%20%20%20%20border-bottom-color%3A%20rgba(255%2C%20255%2C%20255%2C%200.08)%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20html%3Ahas(%23body)%2C%0A%20%20%20%20%20%20html%3Ahas(%23body)%20body%2C%0A%20%20%20%20%20%20%23body%2C%0A%20%20%20%20%20%20%23body%20%23header%2C%0A%20%20%20%20%20%20%23body%20%23pageContent%2C%0A%20%20%20%20%20%20%23body%20%23sidebar%2C%0A%20%20%20%20%20%20%23body%20%23footer%2C%0A%20%20%20%20%20%20%23body%20.roundbox%2C%0A%20%20%20%20%20%20%23body%20.sidebox%2C%0A%20%20%20%20%20%20%23body%20.problem-statement%2C%0A%20%20%20%20%20%20%23body%20.ttypography%2C%0A%20%20%20%20%20%20%23body%20.problem-statement%20.header%2C%0A%20%20%20%20%20%20%23body%20.problem-statement%20.section-title%2C%0A%20%20%20%20%20%20%23body%20.caption%2C%0A%20%20%20%20%20%20%23body%20.titled%2C%0A%20%20%20%20%20%20%23body%20.menu-list%20li%20a%2C%0A%20%20%20%20%20%20%23body%20.second-level-menu-list%20li%20a%2C%0A%20%20%20%20%20%20%23body%20mjx-container%2C%0A%20%20%20%20%20%20%23body%20.MathJax%2C%0A%20%20%20%20%20%20%23body%20.MathJax_Display%20%7B%0A%20%20%20%20%20%20%20%20color%3A%20%23f4f4f6%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20.problem-statement%20.header%20.property-title%2C%0A%20%20%20%20%20%20%23body%20.problem-statement%20.epigraph%2C%0A%20%20%20%20%20%20%23body%20.smaller%20%7B%0A%20%20%20%20%20%20%20%20color%3A%20rgba(244%2C%20244%2C%20246%2C%200.65)%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20a%2C%0A%20%20%20%20%20%20%23body%20%23header%20a%2C%0A%20%20%20%20%20%20%23body%20%23pageContent%20a%2C%0A%20%20%20%20%20%20%23body%20%23sidebar%20a%20%7B%0A%20%20%20%20%20%20%20%20color%3A%20%23e4e4e7%20!important%3B%0A%20%20%20%20%20%20%20%20text-decoration-color%3A%20rgba(244%2C%20244%2C%20246%2C%200.35)%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20%23sidebar%20a%3Ahover%2C%0A%20%20%20%20%20%20%23body%20.sidebox%20a%3Ahover%2C%0A%20%20%20%20%20%20%23body%20.roundbox%20a%3Ahover%20%7B%0A%20%20%20%20%20%20%20%20color%3A%20%23ffffff%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20.second-level-menu-list%20li.backLava%20%7B%0A%20%20%20%20%20%20%20%20background-color%3A%20rgba(255%2C%20255%2C%20255%2C%200.12)%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20.menu-list%20li.current%20%7B%0A%20%20%20%20%20%20%20%20border-bottom-color%3A%20rgba(255%2C%20255%2C%20255%2C%200.6)%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20.roundbox%2C%0A%20%20%20%20%20%20%23body%20.sidebox%2C%0A%20%20%20%20%20%20%23body%20.datatable%20%7B%0A%20%20%20%20%20%20%20%20border-color%3A%20rgba(255%2C%20255%2C%20255%2C%200.14)%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20.roundbox%20.titled%2C%0A%20%20%20%20%20%20%23body%20.sidebox%20.titled%20%7B%0A%20%20%20%20%20%20%20%20border-bottom-color%3A%20rgba(255%2C%20255%2C%20255%2C%200.12)%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20.sidebox%20ul%20li%2C%0A%20%20%20%20%20%20%23body%20.sidebox%20li%2C%0A%20%20%20%20%20%20%23body%20.roundbox%20ul%20li%2C%0A%20%20%20%20%20%20%23body%20.roundbox%20li%20%7B%0A%20%20%20%20%20%20%20%20background-color%3A%20transparent%20!important%3B%0A%20%20%20%20%20%20%20%20border-color%3A%20rgba(255%2C%20255%2C%20255%2C%200.1)%20!important%3B%0A%20%20%20%20%20%20%20%20color%3A%20%23f4f4f6%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20.sidebox%20ul%20li%3Ahover%2C%0A%20%20%20%20%20%20%23body%20.sidebox%20li%3Ahover%2C%0A%20%20%20%20%20%20%23body%20.roundbox%20ul%20li%3Ahover%2C%0A%20%20%20%20%20%20%23body%20.roundbox%20li%3Ahover%2C%0A%20%20%20%20%20%20%23body%20.sidebox%20.highlighted%2C%0A%20%20%20%20%20%20%23body%20.roundbox%20.highlighted%20%7B%0A%20%20%20%20%20%20%20%20background-color%3A%20rgba(255%2C%20255%2C%20255%2C%200.08)%20!important%3B%0A%20%20%20%20%20%20%20%20border-color%3A%20rgba(255%2C%20255%2C%20255%2C%200.16)%20!important%3B%0A%20%20%20%20%20%20%20%20color%3A%20%23f4f4f6%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20.sidebox%20.rtable%20td%2C%0A%20%20%20%20%20%20%23body%20.sidebox%20.rtable%20th%20%7B%0A%20%20%20%20%20%20%20%20background%3A%20transparent%20!important%3B%0A%20%20%20%20%20%20%20%20border-color%3A%20rgba(255%2C%20255%2C%20255%2C%200.12)%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20.tag-box%20%7B%0A%20%20%20%20%20%20%20%20background-color%3A%20rgba(255%2C%20255%2C%20255%2C%200.08)%20!important%3B%0A%20%20%20%20%20%20%20%20border%3A%201px%20solid%20rgba(255%2C%20255%2C%20255%2C%200.14)%20!important%3B%0A%20%20%20%20%20%20%20%20color%3A%20%23f4f4f6%20!important%3B%0A%20%20%20%20%20%20%20%20border-radius%3A%205px%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20.alert%2C%0A%20%20%20%20%20%20%23body%20.alert-info%2C%0A%20%20%20%20%20%20%23body%20.alert-success%2C%0A%20%20%20%20%20%20%23body%20.alert-warning%20%7B%0A%20%20%20%20%20%20%20%20background-color%3A%20rgba(255%2C%20255%2C%20255%2C%200.07)%20!important%3B%0A%20%20%20%20%20%20%20%20border-color%3A%20rgba(255%2C%20255%2C%20255%2C%200.16)%20!important%3B%0A%20%20%20%20%20%20%20%20color%3A%20%23f4f4f6%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20.problem-statement%20.sample-tests%20.sample-test%20.input%2C%0A%20%20%20%20%20%20%23body%20.problem-statement%20.sample-tests%20.sample-test%20.output%20%7B%0A%20%20%20%20%20%20%20%20border%3A%201px%20solid%20rgba(255%2C%20255%2C%20255%2C%200.14)%20!important%3B%0A%20%20%20%20%20%20%20%20background%3A%20rgba(255%2C%20255%2C%20255%2C%200.04)%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20.problem-statement%20.sample-tests%20.sample-test%20.title%20%7B%0A%20%20%20%20%20%20%20%20background%3A%20rgba(255%2C%20255%2C%20255%2C%200.07)%20!important%3B%0A%20%20%20%20%20%20%20%20color%3A%20%23f4f4f6%20!important%3B%0A%20%20%20%20%20%20%20%20border-bottom%3A%201px%20solid%20rgba(255%2C%20255%2C%20255%2C%200.12)%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20.problem-statement%20.sample-tests%20.sample-test%20pre%2C%0A%20%20%20%20%20%20%23body%20.problem-statement%20pre%2C%0A%20%20%20%20%20%20%23body%20.problem-statement%20code%2C%0A%20%20%20%20%20%20%23body%20.ttypography%20.tex-font-style-tt%20%7B%0A%20%20%20%20%20%20%20%20background%3A%20rgba(255%2C%20255%2C%20255%2C%200.05)%20!important%3B%0A%20%20%20%20%20%20%20%20color%3A%20%23f4f4f6%20!important%3B%0A%20%20%20%20%20%20%20%20border-color%3A%20rgba(255%2C%20255%2C%20255%2C%200.12)%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20.problem-statement%20.test-example-line-even%20%7B%0A%20%20%20%20%20%20%20%20background%3A%20rgba(255%2C%20255%2C%20255%2C%200.04)%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20.problem-statement%20.test-example-line-odd%20%7B%0A%20%20%20%20%20%20%20%20background%3A%20transparent%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20table%2C%0A%20%20%20%20%20%20%23body%20th%2C%0A%20%20%20%20%20%20%23body%20td%2C%0A%20%20%20%20%20%20%23body%20.datatable%20td%2C%0A%20%20%20%20%20%20%23body%20.datatable%20th%2C%0A%20%20%20%20%20%20%23body%20.datatable%20td.dark%2C%0A%20%20%20%20%20%20%23body%20.datatable%20tr.dark%20td%20%7B%0A%20%20%20%20%20%20%20%20border-color%3A%20rgba(255%2C%20255%2C%20255%2C%200.14)%20!important%3B%0A%20%20%20%20%20%20%20%20background%3A%20transparent%20!important%3B%0A%20%20%20%20%20%20%20%20color%3A%20%23f4f4f6%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20.datatable%20tr.dark%20td%2C%0A%20%20%20%20%20%20%23body%20.datatable%20td.dark%20%7B%0A%20%20%20%20%20%20%20%20background%3A%20rgba(255%2C%20255%2C%20255%2C%200.04)%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20.problem-statement%20img%20%7B%0A%20%20%20%20%20%20%20%20background%3A%20%23fcfcfd%20!important%3B%0A%20%20%20%20%20%20%20%20padding%3A%206px%20!important%3B%0A%20%20%20%20%20%20%20%20border-radius%3A%207px%20!important%3B%0A%20%20%20%20%20%20%20%20border%3A%201px%20solid%20rgba(255%2C%20255%2C%20255%2C%200.15)%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20.sidebox%20ul%20li%20img%20%7B%0A%20%20%20%20%20%20%20%20background%3A%20transparent%20!important%3B%0A%20%20%20%20%20%20%20%20padding%3A%200%20!important%3B%0A%20%20%20%20%20%20%20%20border%3A%200%20!important%3B%0A%20%20%20%20%20%20%20%20vertical-align%3A%20middle%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20.problem-statement%20.input-output-copier%20%7B%0A%20%20%20%20%20%20%20%20background%3A%20rgba(255%2C%20255%2C%20255%2C%200.1)%20!important%3B%0A%20%20%20%20%20%20%20%20color%3A%20%23f4f4f6%20!important%3B%0A%20%20%20%20%20%20%20%20border%3A%201px%20solid%20rgba(255%2C%20255%2C%20255%2C%200.18)%20!important%3B%0A%20%20%20%20%20%20%20%20border-radius%3A%205px%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20.problem-statement%20.input-output-copier%3Ahover%20%7B%0A%20%20%20%20%20%20%20%20background%3A%20rgba(255%2C%20255%2C%20255%2C%200.18)%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20.submit-form%2C%0A%20%20%20%20%20%20%23body%20.table-form%2C%0A%20%20%20%20%20%20%23body%20.table-form%20td%2C%0A%20%20%20%20%20%20%23body%20.field-name%2C%0A%20%20%20%20%20%20%23body%20.shiftUp%2C%0A%20%20%20%20%20%20%23body%20.notice%20%7B%0A%20%20%20%20%20%20%20%20color%3A%20%23f4f4f6%20!important%3B%0A%20%20%20%20%20%20%20%20background%3A%20transparent%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20select%2C%0A%20%20%20%20%20%20%23body%20textarea%2C%0A%20%20%20%20%20%20%23body%20input%5Btype%3D%22text%22%5D%2C%0A%20%20%20%20%20%20%23body%20input%5Btype%3D%22password%22%5D%2C%0A%20%20%20%20%20%20%23body%20input%5Btype%3D%22file%22%5D%2C%0A%20%20%20%20%20%20%23body%20input%5Btype%3D%22number%22%5D%2C%0A%20%20%20%20%20%20%23body%20input%5Btype%3D%22search%22%5D%20%7B%0A%20%20%20%20%20%20%20%20background%3A%20rgba(24%2C%2024%2C%2027%2C%200.85)%20!important%3B%0A%20%20%20%20%20%20%20%20color%3A%20%23f4f4f6%20!important%3B%0A%20%20%20%20%20%20%20%20border%3A%201px%20solid%20rgba(255%2C%20255%2C%20255%2C%200.22)%20!important%3B%0A%20%20%20%20%20%20%20%20border-radius%3A%206px%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20select%20option%20%7B%0A%20%20%20%20%20%20%20%20background%3A%20%2318181b%20!important%3B%0A%20%20%20%20%20%20%20%20color%3A%20%23f4f4f6%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20input%5Btype%3D%22submit%22%5D%2C%0A%20%20%20%20%20%20%23body%20button%2C%0A%20%20%20%20%20%20%23body%20.submit%20%7B%0A%20%20%20%20%20%20%20%20background%3A%20%23ededf0%20!important%3B%0A%20%20%20%20%20%20%20%20color%3A%20%23121214%20!important%3B%0A%20%20%20%20%20%20%20%20border%3A%201px%20solid%20rgba(255%2C%20255%2C%20255%2C%200.2)%20!important%3B%0A%20%20%20%20%20%20%20%20border-radius%3A%206px%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%7D%0A%0A%20%20%20%20%40media%20(prefers-color-scheme%3A%20light)%20%7B%0A%20%20%20%20%20%20%23body%3A%3Abefore%20%7B%0A%20%20%20%20%20%20%20%20background%3A%20rgba(24%2C%2024%2C%2027%2C%200.28)%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20%23header%2C%0A%20%20%20%20%20%20%23body%20.menu-box%20%7B%0A%20%20%20%20%20%20%20%20background-color%3A%20rgba(248%2C%20248%2C%20250%2C%200.92)%20!important%3B%0A%20%20%20%20%20%20%20%20border-bottom%3A%201px%20solid%20rgba(0%2C%200%2C%200%2C%200.12)%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20%23header%20%7B%0A%20%20%20%20%20%20%20%20border-bottom-color%3A%20rgba(0%2C%200%2C%200%2C%200.06)%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20html%3Ahas(%23body)%2C%0A%20%20%20%20%20%20html%3Ahas(%23body)%20body%2C%0A%20%20%20%20%20%20%23body%2C%0A%20%20%20%20%20%20%23body%20%23header%2C%0A%20%20%20%20%20%20%23body%20%23pageContent%2C%0A%20%20%20%20%20%20%23body%20%23sidebar%2C%0A%20%20%20%20%20%20%23body%20.problem-statement%2C%0A%20%20%20%20%20%20%23body%20.ttypography%2C%0A%20%20%20%20%20%20%23body%20mjx-container%2C%0A%20%20%20%20%20%20%23body%20.MathJax%2C%0A%20%20%20%20%20%20%23body%20.MathJax_Display%20%7B%0A%20%20%20%20%20%20%20%20color%3A%20%2318181b%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20.second-level-menu-list%20li.backLava%20%7B%0A%20%20%20%20%20%20%20%20background-color%3A%20rgba(0%2C%200%2C%200%2C%200.08)%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20.sidebox%20ul%20li%3Ahover%2C%0A%20%20%20%20%20%20%23body%20.sidebox%20li%3Ahover%2C%0A%20%20%20%20%20%20%23body%20.roundbox%20ul%20li%3Ahover%2C%0A%20%20%20%20%20%20%23body%20.roundbox%20li%3Ahover%20%7B%0A%20%20%20%20%20%20%20%20background-color%3A%20rgba(0%2C%200%2C%200%2C%200.05)%20!important%3B%0A%20%20%20%20%20%20%20%20border-color%3A%20rgba(0%2C%200%2C%200%2C%200.12)%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20.problem-statement%20.sample-tests%20.sample-test%20.input%2C%0A%20%20%20%20%20%20%23body%20.problem-statement%20.sample-tests%20.sample-test%20.output%20%7B%0A%20%20%20%20%20%20%20%20border%3A%201px%20solid%20rgba(0%2C%200%2C%200%2C%200.12)%20!important%3B%0A%20%20%20%20%20%20%20%20background%3A%20rgba(0%2C%200%2C%200%2C%200.03)%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20.problem-statement%20.sample-tests%20.sample-test%20.title%20%7B%0A%20%20%20%20%20%20%20%20background%3A%20rgba(0%2C%200%2C%200%2C%200.05)%20!important%3B%0A%20%20%20%20%20%20%20%20color%3A%20%2318181b%20!important%3B%0A%20%20%20%20%20%20%20%20border-bottom%3A%201px%20solid%20rgba(0%2C%200%2C%200%2C%200.1)%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20.problem-statement%20.sample-tests%20.sample-test%20pre%2C%0A%20%20%20%20%20%20%23body%20.problem-statement%20pre%2C%0A%20%20%20%20%20%20%23body%20.problem-statement%20code%2C%0A%20%20%20%20%20%20%23body%20.ttypography%20.tex-font-style-tt%20%7B%0A%20%20%20%20%20%20%20%20background%3A%20rgba(0%2C%200%2C%200%2C%200.04)%20!important%3B%0A%20%20%20%20%20%20%20%20color%3A%20%2318181b%20!important%3B%0A%20%20%20%20%20%20%20%20border-color%3A%20rgba(0%2C%200%2C%200%2C%200.1)%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20%23body%20select%2C%0A%20%20%20%20%20%20%23body%20textarea%2C%0A%20%20%20%20%20%20%23body%20input%5Btype%3D%22text%22%5D%2C%0A%20%20%20%20%20%20%23body%20input%5Btype%3D%22password%22%5D%2C%0A%20%20%20%20%20%20%23body%20input%5Btype%3D%22file%22%5D%2C%0A%20%20%20%20%20%20%23body%20input%5Btype%3D%22number%22%5D%2C%0A%20%20%20%20%20%20%23body%20input%5Btype%3D%22search%22%5D%20%7B%0A%20%20%20%20%20%20%20%20background%3A%20rgba(255%2C%20255%2C%20255%2C%200.85)%20!important%3B%0A%20%20%20%20%20%20%20%20color%3A%20%2318181b%20!important%3B%0A%20%20%20%20%20%20%20%20border%3A%201px%20solid%20rgba(0%2C%200%2C%200%2C%200.2)%20!important%3B%0A%20%20%20%20%20%20%20%20border-radius%3A%206px%20!important%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%7D%0A%20%20%60%3B%0A%0A%20%20function%20getSheetUri()%20%7B%0A%20%20%20%20if%20(cachedSheetUri)%20return%20cachedSheetUri%3B%0A%20%20%20%20try%20%7B%0A%20%20%20%20%20%20const%20io%20%3D%0A%20%20%20%20%20%20%20%20typeof%20Services%20!%3D%3D%20%22undefined%22%20%26%26%20Services.io%0A%20%20%20%20%20%20%20%20%20%20%3F%20Services.io%0A%20%20%20%20%20%20%20%20%20%20%3A%20(typeof%20Cc%20!%3D%3D%20%22undefined%22%20%3F%20Cc%20%3A%20Components.classes)%5B%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20%22%40mozilla.org%2Fnetwork%2Fio-service%3B1%22%0A%20%20%20%20%20%20%20%20%20%20%20%20%5D.getService(%0A%20%20%20%20%20%20%20%20%20%20%20%20%20%20(typeof%20Ci%20!%3D%3D%20%22undefined%22%20%3F%20Ci%20%3A%20Components.interfaces).nsIIOService%0A%20%20%20%20%20%20%20%20%20%20%20%20)%3B%0A%20%20%20%20%20%20cachedSheetUri%20%3D%20io.newURI(%22data%3Atext%2Fcss%3Bcharset%3Dutf-8%2C%22%20%2B%20encodeURIComponent(CF_EMBED_CSS))%3B%0A%20%20%20%20%20%20return%20cachedSheetUri%3B%0A%20%20%20%20%7D%20catch%20%7B%0A%20%20%20%20%20%20return%20null%3B%0A%20%20%20%20%7D%0A%20%20%7D%0A%0A%20%20function%20injectEmbedStyle(win%2C%20doc)%20%7B%0A%20%20%20%20try%20%7B%0A%20%20%20%20%20%20if%20(!win%20%7C%7C%20!doc%20%7C%7C%20!doc.documentElement)%20return%20false%3B%0A%20%20%20%20%20%20%2F%2F%20Only%20style%20actual%20Codeforces%20pages%3B%20never%20touch%20Cloudflare%20challenge%20widgets%0A%20%20%20%20%20%20if%20(%0A%20%20%20%20%20%20%20%20!doc.querySelector(%22%23body%22)%20%26%26%0A%20%20%20%20%20%20%20%20!doc.querySelector(%22%23pageContent%22)%20%26%26%0A%20%20%20%20%20%20%20%20!doc.querySelector(%22.problem-statement%22)%0A%20%20%20%20%20%20)%20%7B%0A%20%20%20%20%20%20%20%20return%20false%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20if%20(styledWindows.has(win))%20return%20true%3B%0A%0A%20%20%20%20%20%20const%20sheetUri%20%3D%20getSheetUri()%3B%0A%20%20%20%20%20%20const%20wu%20%3D%20win.windowUtils%3B%0A%20%20%20%20%20%20if%20(sheetUri%20%26%26%20wu%20%26%26%20typeof%20wu.loadSheet%20%3D%3D%3D%20%22function%22)%20%7B%0A%20%20%20%20%20%20%20%20wu.loadSheet(sheetUri%2C%20wu.USER_SHEET)%3B%0A%20%20%20%20%20%20%20%20styledWindows.add(win)%3B%0A%20%20%20%20%20%20%20%20lastStyledWin%20%3D%20win%3B%0A%20%20%20%20%20%20%20%20try%20%7B%0A%20%20%20%20%20%20%20%20%20%20sendAsyncMessage(%22Forcecode%3ACaptureDebug%22%2C%20%7B%0A%20%20%20%20%20%20%20%20%20%20%20%20event%3A%20%22sheet_loaded%22%2C%0A%20%20%20%20%20%20%20%20%20%20%20%20url%3A%20String(win.location%3F.href%20%7C%7C%20%22%22)%2C%0A%20%20%20%20%20%20%20%20%20%20%7D)%3B%0A%20%20%20%20%20%20%20%20%7D%20catch%20%7B%7D%0A%20%20%20%20%20%20%20%20return%20true%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%7D%20catch%20(err)%20%7B%0A%20%20%20%20%20%20try%20%7B%0A%20%20%20%20%20%20%20%20sendAsyncMessage(%22Forcecode%3ACaptureDebug%22%2C%20%7B%0A%20%20%20%20%20%20%20%20%20%20event%3A%20%22sheet_error%22%2C%0A%20%20%20%20%20%20%20%20%20%20error%3A%20err%3F.message%20%7C%7C%20String(err)%2C%0A%20%20%20%20%20%20%20%20%7D)%3B%0A%20%20%20%20%20%20%7D%20catch%20%7B%7D%0A%20%20%20%20%7D%0A%20%20%20%20return%20false%3B%0A%20%20%7D%0A%0A%20%20function%20removeEmbedStyle()%20%7B%0A%20%20%20%20try%20%7B%0A%20%20%20%20%20%20const%20win%20%3D%20lastStyledWin%20%7C%7C%20getWin()%3B%0A%20%20%20%20%20%20if%20(!win)%20return%3B%0A%20%20%20%20%20%20if%20(typeof%20Components%20!%3D%3D%20%22undefined%22%20%26%26%20Components.utils%3F.isDeadWrapper%3F.(win))%20return%3B%0A%20%20%20%20%20%20const%20sheetUri%20%3D%20getSheetUri()%3B%0A%20%20%20%20%20%20const%20wu%20%3D%20win.windowUtils%3B%0A%20%20%20%20%20%20if%20(sheetUri%20%26%26%20wu%20%26%26%20typeof%20wu.removeSheet%20%3D%3D%3D%20%22function%22)%20%7B%0A%20%20%20%20%20%20%20%20wu.removeSheet(sheetUri%2C%20wu.USER_SHEET)%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%7D%20catch%20%7B%7D%0A%20%20%20%20lastStyledWin%20%3D%20null%3B%0A%20%20%7D%0A%0A%20%20function%20getWin()%20%7B%0A%20%20%20%20try%20%7B%0A%20%20%20%20%20%20if%20(cleanedUp%20%7C%7C%20typeof%20content%20%3D%3D%3D%20%22undefined%22%20%7C%7C%20!content)%20return%20null%3B%0A%20%20%20%20%20%20if%20(typeof%20Components%20!%3D%3D%20%22undefined%22%20%26%26%20Components.utils%3F.isDeadWrapper%3F.(content))%20%7B%0A%20%20%20%20%20%20%20%20return%20null%3B%0A%20%20%20%20%20%20%7D%0A%20%20%20%20%20%20return%20content%3B%0A%20%20%20%20%7D%20catch%20%7B%0A%20%20%20%20%20%20return%20null%3B%0A%20%20%20%20%7D%0A%20%20%7D%0A%0A%20%20function%20isCodeforcesHost(hostname)%20%7B%0A%20%20%20%20if%20(!hostname)%20return%20false%3B%0A%20%20%20%20const%20h%20%3D%20hostname.toLowerCase().replace(%2F%5C.%24%2F%2C%20%22%22)%3B%0A%20%20%20%20return%20h%20%3D%3D%3D%20%22codeforces.com%22%20%7C%7C%20h.endsWith(%22.codeforces.com%22)%3B%0A%20%20%7D%0A%0A%20%20function%20tryCapture()%20%7B%0A%20%20%20%20if%20(cleanedUp)%20return%20false%3B%0A%20%20%20%20const%20win%20%3D%20getWin()%3B%0A%20%20%20%20if%20(!win)%20return%20false%3B%0A%0A%20%20%20%20let%20href%20%3D%20%22%22%3B%0A%20%20%20%20let%20hostname%20%3D%20%22%22%3B%0A%20%20%20%20try%20%7B%0A%20%20%20%20%20%20href%20%3D%20String(win.location%3F.href%20%7C%7C%20%22%22)%3B%0A%20%20%20%20%20%20hostname%20%3D%20String(win.location%3F.hostname%20%7C%7C%20%22%22)%3B%0A%20%20%20%20%7D%20catch%20%7B%0A%20%20%20%20%20%20return%20false%3B%0A%20%20%20%20%7D%0A%0A%20%20%20%20if%20(!isCodeforcesHost(hostname))%20return%20false%3B%0A%0A%20%20%20%20const%20doc%20%3D%20win.document%3B%0A%20%20%20%20if%20(!doc%20%7C%7C%20!doc.documentElement)%20return%20false%3B%0A%0A%20%20%20%20const%20styled%20%3D%20injectEmbedStyle(win%2C%20doc)%3B%0A%0A%20%20%20%20const%20statementEl%20%3D%20doc.querySelector(%22.problem-statement%22)%3B%0A%20%20%20%20if%20(!statementEl)%20return%20false%3B%0A%0A%20%20%20%20const%20html%20%3D%20doc.documentElement.outerHTML%3B%0A%20%20%20%20if%20(!html)%20return%20false%3B%0A%0A%20%20%20%20const%20sendKey%20%3D%20%60%24%7Bhref%7D%7C%24%7Bhtml.length%7D%60%3B%0A%20%20%20%20if%20(sendKey%20%3D%3D%3D%20lastSentKey)%20return%20true%3B%0A%20%20%20%20lastSentKey%20%3D%20sendKey%3B%0A%0A%20%20%20%20try%20%7B%0A%20%20%20%20%20%20sendAsyncMessage(%22Forcecode%3AProblemHtml%22%2C%20%7B%0A%20%20%20%20%20%20%20%20url%3A%20href%2C%0A%20%20%20%20%20%20%20%20html%2C%0A%20%20%20%20%20%20%20%20styled%2C%0A%20%20%20%20%20%20%7D)%3B%0A%20%20%20%20%7D%20catch%20%7B%7D%0A%20%20%20%20return%20true%3B%0A%20%20%7D%0A%0A%20%20function%20scheduleShortCheck()%20%7B%0A%20%20%20%20if%20(cleanedUp)%20return%3B%0A%20%20%20%20if%20(retryTimer)%20%7B%0A%20%20%20%20%20%20try%20%7B%0A%20%20%20%20%20%20%20%20retryTimer.cancel()%3B%0A%20%20%20%20%20%20%7D%20catch%20%7B%7D%0A%20%20%20%20%20%20retryTimer%20%3D%20null%3B%0A%20%20%20%20%7D%0A%20%20%20%20try%20%7B%0A%20%20%20%20%20%20const%20_Cc%20%3D%20typeof%20Cc%20!%3D%3D%20%22undefined%22%20%3F%20Cc%20%3A%20Components.classes%3B%0A%20%20%20%20%20%20const%20_Ci%20%3D%20typeof%20Ci%20!%3D%3D%20%22undefined%22%20%3F%20Ci%20%3A%20Components.interfaces%3B%0A%20%20%20%20%20%20retryTimer%20%3D%20_Cc%5B%22%40mozilla.org%2Ftimer%3B1%22%5D.createInstance(_Ci.nsITimer)%3B%0A%20%20%20%20%20%20retryTimer.initWithCallback(%0A%20%20%20%20%20%20%20%20%7B%0A%20%20%20%20%20%20%20%20%20%20notify()%20%7B%0A%20%20%20%20%20%20%20%20%20%20%20%20retryTimer%20%3D%20null%3B%0A%20%20%20%20%20%20%20%20%20%20%20%20tryCapture()%3B%0A%20%20%20%20%20%20%20%20%20%20%7D%2C%0A%20%20%20%20%20%20%20%20%7D%2C%0A%20%20%20%20%20%20%20%20600%2C%0A%20%20%20%20%20%20%20%20_Ci.nsITimer.TYPE_ONE_SHOT%0A%20%20%20%20%20%20)%3B%0A%20%20%20%20%7D%20catch%20%7B%0A%20%20%20%20%20%20retryTimer%20%3D%20null%3B%0A%20%20%20%20%7D%0A%20%20%7D%0A%0A%20%20function%20onPageReady()%20%7B%0A%20%20%20%20if%20(cleanedUp)%20return%3B%0A%20%20%20%20if%20(!tryCapture())%20%7B%0A%20%20%20%20%20%20scheduleShortCheck()%3B%0A%20%20%20%20%7D%0A%20%20%7D%0A%0A%20%20addEventListener(%22DOMContentLoaded%22%2C%20onPageReady%2C%20true)%3B%0A%20%20addEventListener(%22load%22%2C%20onPageReady%2C%20true)%3B%0A%20%20addEventListener(%22pageshow%22%2C%20onPageReady%2C%20true)%3B%0A%0A%20%20%2F%2F%20Attempt%20an%20immediate%20capture%20if%20the%20document%20is%20already%20loaded%0A%20%20onPageReady()%3B%0A%0A%20%20const%20stopListener%20%3D%20()%20%3D%3E%20cleanup()%3B%0A%20%20addMessageListener(%22Forcecode%3AStopCapture%22%2C%20stopListener)%3B%0A%0A%20%20function%20onUnload(event)%20%7B%0A%20%20%20%20if%20(event%20%26%26%20event.target%20!%3D%3D%20frameGlobal)%20return%3B%0A%20%20%20%20cleanup()%3B%0A%20%20%7D%0A%0A%20%20function%20cleanup()%20%7B%0A%20%20%20%20if%20(cleanedUp)%20return%3B%0A%20%20%20%20removeEmbedStyle()%3B%0A%20%20%20%20cleanedUp%20%3D%20true%3B%0A%20%20%20%20if%20(retryTimer)%20%7B%0A%20%20%20%20%20%20try%20%7B%0A%20%20%20%20%20%20%20%20retryTimer.cancel()%3B%0A%20%20%20%20%20%20%7D%20catch%20%7B%7D%0A%20%20%20%20%20%20retryTimer%20%3D%20null%3B%0A%20%20%20%20%7D%0A%20%20%20%20try%20%7B%0A%20%20%20%20%20%20removeEventListener(%22DOMContentLoaded%22%2C%20onPageReady%2C%20true)%3B%0A%20%20%20%20%20%20removeEventListener(%22load%22%2C%20onPageReady%2C%20true)%3B%0A%20%20%20%20%20%20removeEventListener(%22pageshow%22%2C%20onPageReady%2C%20true)%3B%0A%20%20%20%20%20%20removeEventListener(%22unload%22%2C%20onUnload%2C%20false)%3B%0A%20%20%20%20%20%20removeMessageListener(%22Forcecode%3AStopCapture%22%2C%20stopListener)%3B%0A%20%20%20%20%7D%20catch%20%7B%7D%0A%20%20%20%20if%20(frameGlobal.__forcecodeCfCaptureCleanup%20%3D%3D%3D%20cleanup)%20%7B%0A%20%20%20%20%20%20try%20%7B%0A%20%20%20%20%20%20%20%20delete%20frameGlobal.__forcecodeCfCaptureCleanup%3B%0A%20%20%20%20%20%20%7D%20catch%20%7B%7D%0A%20%20%20%20%7D%0A%20%20%7D%0A%0A%20%20addEventListener(%22unload%22%2C%20onUnload%2C%20false)%3B%0A%20%20frameGlobal.__forcecodeCfCaptureCleanup%20%3D%20cleanup%3B%0A%7D).call(this)%3B%0A%2F%2F%23%20sourceURL%3Dforcecode-cf-capture-frame.js%0A";

  // --- src/core/urlMatcher.mjs ---
  /**
   * URL classifier and blocking matrix for Forcecode.
   * Covers X, Facebook, Instagram, Threads, Reels/Watch short-form video, DMs, Codeforces, allowlists, and settings pages.
   */

  const SOCIAL_PLATFORMS = [
    {
      id: "x",
      domains: ["x.com", "twitter.com"],
      dmPrefixes: ["/messages"],
      reelPrefixes: [],
    },
    {
      id: "facebook",
      domains: ["facebook.com"],
      dmPrefixes: ["/messages", "/messenger"],
      reelPrefixes: ["/reel", "/reels", "/watch"],
    },
    {
      id: "instagram",
      domains: ["instagram.com"],
      dmPrefixes: ["/direct"],
      reelPrefixes: ["/reels", "/reel"],
    },
    {
      id: "threads",
      domains: ["threads.net", "threads.com"],
      dmPrefixes: [],
      reelPrefixes: [],
    },
  ];

  const ALWAYS_ALLOWED_DOMAINS = ["codeforces.com"];

  function normalizeDomain(raw) {
    if (!raw || typeof raw !== "string") return "";
    let text = raw.trim().toLowerCase();
    if (!text) return "";
    try {
      if (text.includes("://")) {
        text = new URL(text).hostname.toLowerCase();
      } else {
        text = text.split("/")[0].split(":")[0];
      }
    } catch {
      text = text.split("/")[0].split(":")[0];
    }
    return text.replace(/^\.+|\.+$/g, "");
  }

  function parseAllowlist(raw) {
    if (Array.isArray(raw)) {
      return raw.map(normalizeDomain).filter(Boolean);
    }
    if (typeof raw !== "string") return [];
    return raw
      .split(/[\s,;]+/)
      .map(normalizeDomain)
      .filter(Boolean);
  }

  function hostMatchesDomain(hostname, domain) {
    if (!hostname || !domain) return false;
    return hostname === domain || hostname.endsWith("." + domain);
  }

  function pathMatchesPrefix(pathname, prefix) {
    return pathname === prefix || pathname.startsWith(prefix + "/");
  }

  function classifyUrl(rawUrl, options = {}) {
    const exemptDMs = options.exemptDMs !== false;
    const reelsMultiplier = options.reelsMultiplier !== false;
    const allowlist = parseAllowlist(options.allowlist);

    if (!rawUrl || typeof rawUrl !== "string") {
      return { kind: "other", platform: null, feedType: null, multiplier: 0, hostname: "" };
    }

    const trimmed = rawUrl.trim();
    const lower = trimmed.toLowerCase();

    if (lower.startsWith("about:preferences") || lower.startsWith("about:addons")) {
      return { kind: "settings", platform: null, feedType: null, multiplier: 0, hostname: "" };
    }

    let parsed;
    try {
      parsed = new URL(trimmed);
    } catch {
      return { kind: "other", platform: null, feedType: null, multiplier: 0, hostname: "" };
    }

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { kind: "other", platform: null, feedType: null, multiplier: 0, hostname: "" };
    }

    const hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");
    const pathname = (parsed.pathname || "/").toLowerCase();

    // Codeforces is always allowed so users can read and submit solutions.
    if (ALWAYS_ALLOWED_DOMAINS.some((d) => hostMatchesDomain(hostname, d))) {
      return {
        kind: "codeforces",
        platform: "codeforces",
        feedType: null,
        multiplier: 0,
        hostname,
      };
    }

    // Evaluate monitored social platforms before custom allowlist.
    for (const platform of SOCIAL_PLATFORMS) {
      if (platform.domains.some((d) => hostMatchesDomain(hostname, d))) {
        if (exemptDMs && platform.dmPrefixes.some((p) => pathMatchesPrefix(pathname, p))) {
          return { kind: "dm", platform: platform.id, feedType: null, multiplier: 0, hostname };
        }

        const isReel =
          reelsMultiplier && platform.reelPrefixes.some((p) => pathMatchesPrefix(pathname, p));

        return {
          kind: "feed",
          platform: platform.id,
          feedType: isReel ? "reel" : "standard",
          multiplier: isReel ? 2.2 : 1.0,
          highHook: isReel,
          hostname,
        };
      }
    }

    if (allowlist.some((d) => hostMatchesDomain(hostname, d))) {
      return { kind: "allowlisted", platform: null, feedType: null, multiplier: 0, hostname };
    }

    return { kind: "other", platform: null, feedType: null, multiplier: 0, hostname };
  }

  /**
   * Determines whether a classified URL should be blocked under the current Forcecode mode.
   */
  function isUrlBlocked(urlMatch, mode, options = {}) {
    const guardSettings = Boolean(options.guardSettings);

    if (mode === "setup" || mode === "active") {
      return false;
    }

    if (mode === "daily_gate" || mode === "emergency_pause") {
      return urlMatch.kind === "feed";
    }

    if (mode === "hard_focus_lock") {
      if (urlMatch.kind === "codeforces" || urlMatch.kind === "allowlisted") {
        return false;
      }
      if (urlMatch.kind === "settings") {
        return guardSettings;
      }
      return true;
    }

    return false;
  }

  // --- src/core/codeforces.mjs ---
  /**
   * Public Codeforces API client, unsolved problem selector, and AC verifier.
   * Accepts an injectable fetchFn for deterministic unit tests and browser chrome compatibility.
   */

  const CF_API_BASE = "https://codeforces.com/api";
  const CF_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
  const CF_MIN_VERIFY_INTERVAL_MS = 5000;
  const CF_REQUEST_TIMEOUT_MS = 10_000;

  function problemKey(problem) {
    if (!problem || problem.contestId == null || !problem.index) return "";
    return `${problem.contestId}${String(problem.index).trim().toUpperCase()}`;
  }

  function problemUrl(problem) {
    if (!problem || problem.contestId == null || !problem.index) {
      return "https://codeforces.com/problemset";
    }
    return `https://codeforces.com/problemset/problem/${problem.contestId}/${encodeURIComponent(
      String(problem.index).trim()
    )}`;
  }

  async function fetchCfJson(url, fetchFn, timeoutMs = CF_REQUEST_TIMEOUT_MS) {
    const fetchOptions = { cache: "no-store" };
    let controller = null;
    let timerId = null;

    if (Number.isFinite(timeoutMs) && timeoutMs > 0) {
      if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
        fetchOptions.signal = AbortSignal.timeout(timeoutMs);
      } else if (typeof AbortController !== "undefined") {
        controller = new AbortController();
        fetchOptions.signal = controller.signal;
        timerId = setTimeout(() => controller.abort(), timeoutMs);
      }
    }

    try {
      const res = await fetchFn(url, fetchOptions);
      let data = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }

      if (!res.ok) {
        const comment = data && typeof data.comment === "string" ? data.comment.trim() : "";
        throw new Error(comment || `Codeforces API HTTP ${res.status}`);
      }
      if (!data || data.status !== "OK") {
        throw new Error(data?.comment || "Codeforces API returned non-OK status");
      }
      return data.result;
    } finally {
      if (timerId !== null) {
        clearTimeout(timerId);
      }
    }
  }

  async function fetchProblemset(fetchFn = globalThis.fetch) {
    const result = await fetchCfJson(`${CF_API_BASE}/problemset.problems`, fetchFn);
    const rawProblems = Array.isArray(result?.problems) ? result.problems : [];

    return rawProblems
      .filter((p) => {
        if (!p || p.contestId == null || !p.index || !Number.isFinite(p.rating)) {
          return false;
        }
        const tags = Array.isArray(p.tags) ? p.tags : [];
        return !tags.includes("*special");
      })
      .map((p) => ({
        contestId: p.contestId,
        index: String(p.index).toUpperCase(),
        name: p.name || `${p.contestId}${p.index}`,
        rating: p.rating,
        tags: Array.isArray(p.tags) ? p.tags : [],
      }));
  }

  async function fetchSolvedSet(handle, fetchFn = globalThis.fetch, count = 2000) {
    const cleanHandle = String(handle || "").trim();
    if (!cleanHandle) return new Set();

    const url = `${CF_API_BASE}/user.status?handle=${encodeURIComponent(
      cleanHandle
    )}&from=1&count=${count}`;
    const submissions = await fetchCfJson(url, fetchFn);
    const solved = new Set();

    if (Array.isArray(submissions)) {
      for (const sub of submissions) {
        if (sub?.verdict === "OK" && sub?.problem) {
          const key = problemKey(sub.problem);
          if (key) solved.add(key);
        }
      }
    }
    return solved;
  }

  function pickProblem(problems, solvedSet, options = {}) {
    const minR = Number.isFinite(options.minRating) ? options.minRating : 1600;
    const maxR = Number.isFinite(options.maxRating) ? options.maxRating : 2000;
    const low = Math.min(minR, maxR);
    const high = Math.max(minR, maxR);
    const rng = typeof options.rng === "function" ? options.rng : Math.random;

    const solved = solvedSet instanceof Set ? solvedSet : new Set(solvedSet || []);
    const excluded = new Set(
      (options.excludeKeys || []).map((k) => String(k).toUpperCase())
    );

    const filterRange = (lo, hi) =>
      (problems || []).filter((p) => {
        if (!p || !Number.isFinite(p.rating)) return false;
        if (p.rating < lo || p.rating > hi) return false;
        const tags = Array.isArray(p.tags) ? p.tags : [];
        if (tags.includes("*special")) return false;
        const key = problemKey(p);
        if (!key || solved.has(key) || excluded.has(key)) return false;
        return true;
      });

    let candidates = filterRange(low, high);
    if (candidates.length === 0) {
      // Graceful fallback if user solved every problem in a narrow band
      candidates = filterRange(Math.max(800, low - 100), Math.min(3500, high + 100));
    }
    if (candidates.length === 0) {
      return null;
    }

    const idx = Math.min(candidates.length - 1, Math.floor(rng() * candidates.length));
    return candidates[idx];
  }

  async function verifySubmission(
    handle,
    targetProblem,
    minTimestampSec,
    fetchFn = globalThis.fetch,
    options = {}
  ) {
    const cleanHandle = String(handle || "").trim();
    if (!cleanHandle) {
      return {
        ok: false,
        rateLimited: false,
        message: "Set your Codeforces handle in Sine preferences first.",
      };
    }
    if (!targetProblem) {
      return {
        ok: false,
        rateLimited: false,
        message: "No problem assigned yet.",
      };
    }

    const nowMs = Number.isFinite(options.nowMs) ? options.nowMs : Date.now();
    const lastCheckAtMs = Number.isFinite(options.lastCheckAtMs) ? options.lastCheckAtMs : 0;
    const minIntervalMs = Number.isFinite(options.minIntervalMs)
      ? options.minIntervalMs
      : CF_MIN_VERIFY_INTERVAL_MS;

    if (lastCheckAtMs > 0 && nowMs - lastCheckAtMs < minIntervalMs) {
      const retryAfterMs = minIntervalMs - (nowMs - lastCheckAtMs);
      return {
        ok: false,
        rateLimited: true,
        retryAfterMs,
        message: `Please wait ${Math.ceil(retryAfterMs / 1000)}s before checking again.`,
      };
    }

    const targetKey = problemKey(targetProblem);
    const url = `${CF_API_BASE}/user.status?handle=${encodeURIComponent(
      cleanHandle
    )}&from=1&count=20`;
    const submissions = await fetchCfJson(url, fetchFn);

    let latestNonOk = null;
    if (Array.isArray(submissions)) {
      for (const sub of submissions) {
        if (!sub || !sub.problem) continue;
        if (problemKey(sub.problem) !== targetKey) continue;
        const createdAt = Number(sub.creationTimeSeconds || 0);
        if (createdAt < minTimestampSec) continue;

        if (sub.verdict === "OK") {
          return {
            ok: true,
            rateLimited: false,
            submissionId: sub.id,
            creationTimeSeconds: createdAt,
            message: `Accepted on ${targetKey}!`,
          };
        }
        if (!latestNonOk) {
          latestNonOk = sub;
        }
      }
    }

    if (latestNonOk) {
      const verdict = latestNonOk.verdict || "IN_QUEUE";
      return {
        ok: false,
        rateLimited: false,
        latestVerdict: verdict,
        message: `Latest attempt on ${targetKey}: ${verdict}. Keep going!`,
      };
    }

    return {
      ok: false,
      rateLimited: false,
      message: `No new Accepted submission found for ${targetKey} yet.`,
    };
  }

  // --- src/core/texToMathml.mjs ---
  /**
   * Zero-dependency recursive-descent TeX -> MathML AST converter for Forcecode.
   * Outputs a safe structured MathML node tree ({ ns: "mathml", tag, attrs, children, text })
   * so browser.xhtml can render via document.createElementNS without innerHTML or CSP issues.
   */

  const TEX_GREEK_LOWER = {
    alpha: "\u03B1",
    beta: "\u03B2",
    gamma: "\u03B3",
    delta: "\u03B4",
    epsilon: "\u03F5",
    varepsilon: "\u03B5",
    zeta: "\u03B6",
    eta: "\u03B7",
    theta: "\u03B8",
    vartheta: "\u03D1",
    iota: "\u03B9",
    kappa: "\u03BA",
    lambda: "\u03BB",
    mu: "\u03BC",
    nu: "\u03BD",
    xi: "\u03BE",
    pi: "\u03C0",
    varpi: "\u03D6",
    rho: "\u03C1",
    varrho: "\u03F1",
    sigma: "\u03C3",
    varsigma: "\u03C2",
    tau: "\u03C4",
    upsilon: "\u03C5",
    phi: "\u03D5",
    varphi: "\u03C6",
    chi: "\u03C7",
    psi: "\u03C8",
    omega: "\u03C9",
  };

  const TEX_GREEK_UPPER = {
    Gamma: "\u0393",
    Delta: "\u0394",
    Theta: "\u0398",
    Lambda: "\u039B",
    Xi: "\u039E",
    Pi: "\u03A0",
    Sigma: "\u03A3",
    Upsilon: "\u03A5",
    Phi: "\u03A6",
    Psi: "\u03A8",
    Omega: "\u03A9",
  };

  const TEX_OPERATORS = {
    le: "\u2264",
    leq: "\u2264",
    leqslant: "\u2264",
    ge: "\u2265",
    geq: "\u2265",
    geqslant: "\u2265",
    ne: "\u2260",
    neq: "\u2260",
    approx: "\u2248",
    equiv: "\u2261",
    sim: "\u223C",
    simeq: "\u2243",
    cong: "\u2245",
    propto: "\u221D",
    cdot: "\u22C5",
    cdotp: "\u22C5",
    cdots: "\u22EF",
    ldots: "\u2026",
    dots: "\u2026",
    vdots: "\u22EE",
    ddots: "\u22F1",
    times: "\u00D7",
    div: "\u00F7",
    pm: "\u00B1",
    mp: "\u2213",
    oplus: "\u2295",
    otimes: "\u2297",
    odot: "\u2299",
    ast: "\u2217",
    star: "\u22C6",
    circ: "\u2218",
    bullet: "\u2022",
    to: "\u2192",
    rightarrow: "\u2192",
    longrightarrow: "\u27F6",
    leftarrow: "\u2190",
    longleftarrow: "\u27F5",
    leftrightarrow: "\u2194",
    longleftrightarrow: "\u27F7",
    Rightarrow: "\u21D2",
    implies: "\u21D2",
    Leftarrow: "\u21D0",
    Leftrightarrow: "\u21D4",
    iff: "\u21D4",
    mapsto: "\u21A6",
    uparrow: "\u2191",
    downarrow: "\u2193",
    in: "\u2208",
    notin: "\u2209",
    ni: "\u220B",
    subset: "\u2282",
    subseteq: "\u2286",
    supset: "\u2283",
    supseteq: "\u2287",
    nsubseteq: "\u2288",
    cup: "\u222A",
    cap: "\u2229",
    setminus: "\u2216",
    forall: "\u2200",
    exists: "\u2203",
    nexists: "\u2204",
    neg: "\u00AC",
    lnot: "\u00AC",
    land: "\u2227",
    wedge: "\u2227",
    lor: "\u2228",
    vee: "\u2228",
    mid: "\u2223",
    nmid: "\u2224",
    parallel: "\u2225",
    perp: "\u22A5",
    angle: "\u2220",
    triangle: "\u25B3",
    partial: "\u2202",
    nabla: "\u2207",
    prime: "\u2032",
    lfloor: "\u230A",
    rfloor: "\u230B",
    lceil: "\u2308",
    rceil: "\u2309",
    langle: "\u27E8",
    rangle: "\u27E9",
    lbrace: "{",
    rbrace: "}",
    vert: "|",
    Vert: "\u2016",
    backslash: "\\",
    colon: ":",
    lt: "<",
    gt: ">",
    ll: "\u226A",
    gg: "\u226B",
    prec: "\u227A",
    succ: "\u227B",
    preceq: "\u2AAF",
    succeq: "\u2AB0",
  };

  const TEX_CONSTANTS = {
    infty: "\u221E",
    emptyset: "\u2205",
    varnothing: "\u2205",
    ell: "\u2113",
    aleph: "\u2135",
    hbar: "\u210F",
  };

  const TEX_BIG_OPERATORS = {
    sum: "\u2211",
    prod: "\u220F",
    coprod: "\u2210",
    int: "\u222B",
    iint: "\u222C",
    iiint: "\u222D",
    oint: "\u222E",
    bigcup: "\u22C3",
    bigcap: "\u22C2",
    bigoplus: "\u2A01",
    bigotimes: "\u2A02",
    bigwedge: "\u22C0",
    bigvee: "\u22C1",
    bigsqcup: "\u2A06",
  };

  const TEX_NAMED_FUNCTIONS = new Set([
    "sin",
    "cos",
    "tan",
    "cot",
    "sec",
    "csc",
    "arcsin",
    "arccos",
    "arctan",
    "sinh",
    "cosh",
    "tanh",
    "log",
    "ln",
    "lg",
    "exp",
    "min",
    "max",
    "inf",
    "sup",
    "lim",
    "limsup",
    "liminf",
    "gcd",
    "lcm",
    "deg",
    "det",
    "dim",
    "ker",
    "arg",
    "Pr",
    "hom",
    "sgn",
    "mex",
  ]);

  const TEX_ACCENTS = {
    overline: { tag: "mover", op: "\u00AF", stretchy: true },
    underline: { tag: "munder", op: "\u0332", stretchy: true },
    bar: { tag: "mover", op: "\u00AF", stretchy: false },
    hat: { tag: "mover", op: "^", stretchy: false },
    widehat: { tag: "mover", op: "^", stretchy: true },
    tilde: { tag: "mover", op: "~", stretchy: false },
    widetilde: { tag: "mover", op: "~", stretchy: true },
    vec: { tag: "mover", op: "\u2192", stretchy: false },
    overrightarrow: { tag: "mover", op: "\u2192", stretchy: true },
    overleftarrow: { tag: "mover", op: "\u2190", stretchy: true },
    dot: { tag: "mover", op: "\u02D9", stretchy: false },
    ddot: { tag: "mover", op: "\u00A8", stretchy: false },
    overbrace: { tag: "mover", op: "\u23DE", stretchy: true },
    underbrace: { tag: "munder", op: "\u23DF", stretchy: true },
  };

  const TEX_FONT_VARIANTS = {
    mathrm: "normal",
    rm: "normal",
    mathbf: "bold",
    bf: "bold",
    boldsymbol: "bold",
    mathit: "italic",
    it: "italic",
    mathcal: "script",
    mathbb: "double-struck",
    mathsf: "sans-serif",
    mathtt: "monospace",
    mathfrak: "fraktur",
  };

  const TEX_BLACKBOARD_MAP = {
    C: "\u2102",
    H: "\u210D",
    N: "\u2115",
    P: "\u2119",
    Q: "\u211A",
    R: "\u211D",
    Z: "\u2124",
  };

  const TEX_SPACES = {
    ",": "0.167em",
    ":": "0.222em",
    ";": "0.278em",
    "!": "-0.167em",
    " ": "0.25em",
    quad: "1em",
    qquad: "2em",
    enspace: "0.5em",
    thinspace: "0.167em",
  };

  const TEX_ESCAPED_CHARS = {
    "{": "{",
    "}": "}",
    "%": "%",
    "_": "_",
    "&": "&",
    "$": "$",
    "#": "#",
    "|": "\u2016",
  };

  const TEX_MATRIX_DELIMS = {
    pmatrix: ["(", ")"],
    bmatrix: ["[", "]"],
    Bmatrix: ["{", "}"],
    vmatrix: ["|", "|"],
    Vmatrix: ["\u2016", "\u2016"],
    matrix: [null, null],
    smallmatrix: [null, null],
    array: [null, null],
    aligned: [null, null],
    align: [null, null],
    "align*": [null, null],
    gathered: [null, null],
    gather: [null, null],
    cases: ["{", null],
  };

  const TEX_IGNORED_COMMANDS = new Set([
    "displaystyle",
    "textstyle",
    "scriptstyle",
    "scriptscriptstyle",
    "limits",
    "nolimits",
    "big",
    "Big",
    "bigg",
    "Bigg",
    "bigl",
    "bigr",
    "Bigl",
    "Bigr",
    "biggl",
    "biggr",
    "Biggl",
    "Biggr",
    "bigm",
    "Bigm",
    "relax",
    "nonumber",
    "notag",
    "mathstrut",
  ]);

  function texEl(tag, children = [], attrs = {}) {
    return { ns: "mathml", tag, attrs, children };
  }

  function texLeaf(tag, text, attrs = {}) {
    return { ns: "mathml", tag, attrs, text };
  }

  function texWrapRow(nodes) {
    if (!nodes || nodes.length === 0) return texEl("mrow", []);
    if (nodes.length === 1) return nodes[0];
    return texEl("mrow", nodes);
  }

  function texTokenize(input) {
    const tokens = [];
    const src = String(input || "");
    let i = 0;

    while (i < src.length) {
      const ch = src[i];

      // Skip whitespace
      if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r") {
        i += 1;
        continue;
      }

      // Comment to end of line
      if (ch === "%") {
        while (i < src.length && src[i] !== "\n") i += 1;
        continue;
      }

      // Command
      if (ch === "\\") {
        if (i + 1 >= src.length) {
          tokens.push({ type: "op", value: "\\" });
          i += 1;
          continue;
        }
        const next = src[i + 1];
        if (/[a-zA-Z]/.test(next)) {
          let j = i + 2;
          while (j < src.length && /[a-zA-Z]/.test(src[j])) j += 1;
          const name = src.slice(i + 1, j);
          // Capture raw brace content for text commands to preserve spaces
          if (
            name === "text" ||
            name === "textrm" ||
            name === "textbf" ||
            name === "textit" ||
            name === "texttt" ||
            name === "mbox" ||
            name === "operatorname"
          ) {
            let k = j;
            while (k < src.length && (src[k] === " " || src[k] === "\t")) k += 1;
            if (src[k] === "{") {
              let depth = 1;
              let m = k + 1;
              while (m < src.length && depth > 0) {
                if (src[m] === "\\" && m + 1 < src.length) {
                  m += 2;
                  continue;
                }
                if (src[m] === "{") depth += 1;
                else if (src[m] === "}") depth -= 1;
                m += 1;
              }
              const rawText = src.slice(k + 1, Math.max(k + 1, m - 1));
              tokens.push({ type: "rawtext", cmd: name, value: rawText });
              i = m;
              continue;
            }
          }
          tokens.push({ type: "cmd", value: name });
          i = j;
          continue;
        }

        if (next === "\\") {
          tokens.push({ type: "newline", value: "\\\\" });
          i += 2;
          continue;
        }

        tokens.push({ type: "cmd", value: next });
        i += 2;
        continue;
      }

      // Number literal
      if (/[0-9]/.test(ch)) {
        let j = i + 1;
        while (j < src.length && /[0-9]/.test(src[j])) j += 1;
        if (src[j] === "." && j + 1 < src.length && /[0-9]/.test(src[j + 1])) {
          j += 1;
          while (j < src.length && /[0-9]/.test(src[j])) j += 1;
        }
        tokens.push({ type: "num", value: src.slice(i, j) });
        i = j;
        continue;
      }

      // ASCII identifier letter
      if (/[a-zA-Z]/.test(ch)) {
        tokens.push({ type: "ident", value: ch });
        i += 1;
        continue;
      }

      // Structural punctuation
      if (ch === "{" || ch === "}" || ch === "^" || ch === "_" || ch === "&" || ch === "'") {
        tokens.push({ type: ch, value: ch });
        i += 1;
        continue;
      }

      // Other symbols/operators
      tokens.push({ type: "op", value: ch });
      i += 1;
    }

    return tokens;
  }

  function texApplyVariant(node, variant) {
    if (!node) return node;
    if (node.tag === "mi" || node.tag === "mn" || node.tag === "mtext") {
      let text = node.text || "";
      if (variant === "double-struck" && TEX_BLACKBOARD_MAP[text]) {
        return texLeaf("mi", TEX_BLACKBOARD_MAP[text], { ...node.attrs });
      }
      return texLeaf(node.tag, text, { ...node.attrs, mathvariant: variant });
    }
    if (Array.isArray(node.children)) {
      return texEl(
        node.tag,
        node.children.map((c) => texApplyVariant(c, variant)),
        { ...node.attrs }
      );
    }
    return node;
  }

  function texCreateParser(tokens, display) {
    let pos = 0;

    function peek(offset = 0) {
      return tokens[pos + offset] || null;
    }

    function next() {
      return tokens[pos++] || null;
    }

    function readDelimiter() {
      const tok = next();
      if (!tok) return null;
      if (tok.type === "op") {
        if (tok.value === ".") return "";
        return tok.value;
      }
      if (tok.type === "cmd") {
        if (TEX_ESCAPED_CHARS[tok.value]) return TEX_ESCAPED_CHARS[tok.value];
        if (TEX_OPERATORS[tok.value]) return TEX_OPERATORS[tok.value];
        return tok.value;
      }
      return tok.value || "";
    }

    function parseGroupOrAtom() {
      const tok = peek();
      if (!tok) return texEl("mrow", []);
      if (tok.type === "{") {
        next();
        const inner = parseSequence((t) => t.type === "}");
        if (peek()?.type === "}") next();
        return texWrapRow(inner);
      }
      const atom = parseAtom();
      return atom || texEl("mrow", []);
    }

    function parseOptionalBracket() {
      if (peek()?.type === "op" && peek().value === "[") {
        next();
        const inner = parseSequence((t) => t.type === "op" && t.value === "]");
        if (peek()?.type === "op" && peek().value === "]") next();
        return texWrapRow(inner);
      }
      return null;
    }

    function parseEnvironment(envName) {
      // Skip column alignment specifier for \begin{array}{cc}
      if (envName === "array" && peek()?.type === "{") {
        parseGroupOrAtom();
      }

      const rows = [];
      let currentRow = [];
      let currentCell = [];

      while (pos < tokens.length) {
        const tok = peek();
        if (tok.type === "cmd" && tok.value === "end") {
          next();
          const endNameNode = parseGroupOrAtom();
          void endNameNode;
          break;
        }
        if (tok.type === "&") {
          next();
          currentRow.push(texEl("mtd", [texWrapRow(currentCell)]));
          currentCell = [];
          continue;
        }
        if (tok.type === "newline") {
          next();
          currentRow.push(texEl("mtd", [texWrapRow(currentCell)]));
          rows.push(texEl("mtr", currentRow));
          currentRow = [];
          currentCell = [];
          continue;
        }
        const expr = parseExpressionItem();
        if (expr) currentCell.push(expr);
      }

      if (currentCell.length > 0 || currentRow.length > 0) {
        currentRow.push(texEl("mtd", [texWrapRow(currentCell)]));
        rows.push(texEl("mtr", currentRow));
      }

      const tableAttrs = envName === "cases" ? { columnalign: "left left" } : {};
      const table = texEl("mtable", rows, tableAttrs);
      const delims = TEX_MATRIX_DELIMS[envName];
      if (delims) {
        const children = [];
        if (delims[0]) children.push(texLeaf("mo", delims[0], { stretchy: "true", fence: "true" }));
        children.push(table);
        if (delims[1]) children.push(texLeaf("mo", delims[1], { stretchy: "true", fence: "true" }));
        return texWrapRow(children);
      }
      return table;
    }

    function parseAtom() {
      const tok = peek();
      if (!tok) return null;

      if (tok.type === "{") {
        next();
        const inner = parseSequence((t) => t.type === "}");
        if (peek()?.type === "}") next();
        return texWrapRow(inner);
      }

      if (tok.type === "num") {
        next();
        return texLeaf("mn", tok.value);
      }

      if (tok.type === "ident") {
        next();
        return texLeaf("mi", tok.value);
      }

      if (tok.type === "op") {
        next();
        const val = tok.value === "-" ? "\u2212" : tok.value;
        return texLeaf("mo", val);
      }

      if (tok.type === "rawtext") {
        next();
        const variant =
          tok.cmd === "textbf"
            ? "bold"
            : tok.cmd === "textit"
            ? "italic"
            : tok.cmd === "texttt"
            ? "monospace"
            : null;
        const attrs = variant ? { mathvariant: variant } : {};
        if (tok.cmd === "operatorname") {
          return texLeaf("mi", tok.value.trim(), { mathvariant: "normal" });
        }
        return texLeaf("mtext", tok.value, attrs);
      }

      if (tok.type === "cmd") {
        next();
        const cmd = tok.value;

        if (TEX_IGNORED_COMMANDS.has(cmd)) {
          return null;
        }

        if (TEX_SPACES[cmd]) {
          return texEl("mspace", [], { width: TEX_SPACES[cmd] });
        }

        if (TEX_ESCAPED_CHARS[cmd]) {
          return texLeaf("mo", TEX_ESCAPED_CHARS[cmd]);
        }

        if (TEX_GREEK_LOWER[cmd]) {
          return texLeaf("mi", TEX_GREEK_LOWER[cmd]);
        }

        if (TEX_GREEK_UPPER[cmd]) {
          return texLeaf("mi", TEX_GREEK_UPPER[cmd], { mathvariant: "normal" });
        }

        if (TEX_CONSTANTS[cmd]) {
          return texLeaf("mi", TEX_CONSTANTS[cmd], { mathvariant: "normal" });
        }

        if (TEX_BIG_OPERATORS[cmd]) {
          return texLeaf("mo", TEX_BIG_OPERATORS[cmd], {
            largeop: "true",
            movablelimits: display ? "false" : "true",
            "data-bigop": "true",
          });
        }

        if (TEX_OPERATORS[cmd]) {
          return texLeaf("mo", TEX_OPERATORS[cmd]);
        }

        if (TEX_NAMED_FUNCTIONS.has(cmd)) {
          return texLeaf("mi", cmd, { mathvariant: "normal" });
        }

        if (cmd === "bmod") {
          return texLeaf("mo", "mod", { lspace: "0.22em", rspace: "0.22em" });
        }

        if (cmd === "pmod") {
          const arg = parseGroupOrAtom();
          return texEl("mrow", [
            texEl("mspace", [], { width: "0.45em" }),
            texLeaf("mo", "("),
            texLeaf("mi", "mod", { mathvariant: "normal" }),
            texEl("mspace", [], { width: "0.25em" }),
            arg,
            texLeaf("mo", ")"),
          ]);
        }

        if (cmd === "mod") {
          const arg = parseGroupOrAtom();
          return texEl("mrow", [
            texEl("mspace", [], { width: "0.45em" }),
            texLeaf("mi", "mod", { mathvariant: "normal" }),
            texEl("mspace", [], { width: "0.25em" }),
            arg,
          ]);
        }

        if (cmd === "frac" || cmd === "dfrac" || cmd === "tfrac" || cmd === "cfrac") {
          const num = parseGroupOrAtom();
          const den = parseGroupOrAtom();
          return texEl("mfrac", [num, den]);
        }

        if (cmd === "binom" || cmd === "dbinom" || cmd === "tbinom") {
          const top = parseGroupOrAtom();
          const bot = parseGroupOrAtom();
          return texEl("mrow", [
            texLeaf("mo", "(", { stretchy: "true", fence: "true" }),
            texEl("mfrac", [top, bot], { linethickness: "0" }),
            texLeaf("mo", ")", { stretchy: "true", fence: "true" }),
          ]);
        }

        if (cmd === "sqrt") {
          const opt = parseOptionalBracket();
          const body = parseGroupOrAtom();
          if (opt) {
            return texEl("mroot", [body, opt]);
          }
          return texEl("msqrt", [body]);
        }

        if (cmd === "left") {
          const openDelim = readDelimiter();
          const inner = parseSequence((t) => t.type === "cmd" && t.value === "right");
          let closeDelim = "";
          if (peek()?.type === "cmd" && peek().value === "right") {
            next();
            closeDelim = readDelimiter() || "";
          }
          const children = [];
          if (openDelim) {
            children.push(texLeaf("mo", openDelim, { stretchy: "true", fence: "true" }));
          }
          children.push(...inner);
          if (closeDelim) {
            children.push(texLeaf("mo", closeDelim, { stretchy: "true", fence: "true" }));
          }
          return texEl("mrow", children);
        }

        if (cmd === "right") {
          // Stray \right without matching \left
          const d = readDelimiter();
          return d ? texLeaf("mo", d) : null;
        }

        if (TEX_ACCENTS[cmd]) {
          const spec = TEX_ACCENTS[cmd];
          const base = parseGroupOrAtom();
          return texEl(
            spec.tag,
            [base, texLeaf("mo", spec.op, { stretchy: spec.stretchy ? "true" : "false" })],
            { accent: spec.tag === "mover" ? "true" : "false" }
          );
        }

        if (TEX_FONT_VARIANTS[cmd]) {
          const variant = TEX_FONT_VARIANTS[cmd];
          const arg = parseGroupOrAtom();
          return texApplyVariant(arg, variant);
        }

        if (cmd === "begin") {
          let envName = "";
          if (peek()?.type === "{") {
            next();
            while (peek() && peek().type !== "}") {
              envName += next().value;
            }
            if (peek()?.type === "}") next();
          }
          return parseEnvironment(envName.trim());
        }

        if (cmd === "not") {
          const nextTok = peek();
          if (nextTok?.type === "cmd" && nextTok.value === "in") {
            next();
            return texLeaf("mo", "\u2209");
          }
          if (nextTok?.type === "op" && nextTok.value === "=") {
            next();
            return texLeaf("mo", "\u2260");
          }
          return texLeaf("mo", "\u00AC");
        }

        // Graceful fallback for unknown commands: never throw or drop content
        return texLeaf("mtext", `\\${cmd}`, { class: "fc-tex-fallback" });
      }

      // Consume unexpected token safely
      next();
      return texLeaf("mtext", tok.value || "");
    }

    function parseExpressionItem() {
      let base = parseAtom();
      if (!base) return null;

      let sub = null;
      let sup = null;

      while (pos < tokens.length) {
        const tok = peek();
        if (tok.type === "'") {
          let primes = "";
          while (peek()?.type === "'") {
            next();
            primes += "\u2032";
          }
          const primeNode = texLeaf("mo", primes);
          sup = sup ? texEl("mrow", [sup, primeNode]) : primeNode;
          continue;
        }
        if (tok.type === "_") {
          next();
          sub = parseGroupOrAtom();
          continue;
        }
        if (tok.type === "^") {
          next();
          sup = parseGroupOrAtom();
          continue;
        }
        if (tok.type === "cmd" && (tok.value === "limits" || tok.value === "nolimits")) {
          next();
          continue;
        }
        break;
      }

      if (sub || sup) {
        const isBigOp = base.attrs && base.attrs["data-bigop"] === "true";
        const cleanBase = isBigOp
          ? texLeaf(base.tag, base.text, {
              largeop: base.attrs.largeop,
              movablelimits: base.attrs.movablelimits,
            })
          : base;

        if (isBigOp && display) {
          if (sub && sup) return texEl("munderover", [cleanBase, sub, sup]);
          if (sub) return texEl("munder", [cleanBase, sub]);
          return texEl("mover", [cleanBase, sup]);
        }

        if (sub && sup) return texEl("msubsup", [cleanBase, sub, sup]);
        if (sub) return texEl("msub", [cleanBase, sub]);
        return texEl("msup", [cleanBase, sup]);
      }

      if (base.attrs && base.attrs["data-bigop"]) {
        return texLeaf(base.tag, base.text, {
          largeop: base.attrs.largeop,
          movablelimits: base.attrs.movablelimits,
        });
      }

      return base;
    }

    function parseSequence(stopPredicate) {
      const items = [];
      while (pos < tokens.length) {
        const tok = peek();
        if (stopPredicate && stopPredicate(tok)) break;
        if (tok.type === "}" || tok.type === "&" || tok.type === "newline") break;
        if (tok.type === "cmd" && tok.value === "end") break;

        const item = parseExpressionItem();
        if (item) items.push(item);
      }
      return items;
    }

    return {
      parse() {
        return parseSequence(null);
      },
    };
  }

  /**
   * Convert a TeX math expression (without surrounding $$$ delimiters) into a safe MathML node tree.
   * @param {string} tex
   * @param {{ display?: boolean }} [options]
   * @returns {{ ns: "mathml", tag: "math", attrs: Record<string, string>, children: Array }}
   */
  function texToMathml(tex, options = {}) {
    const display = Boolean(options.display);
    const cleaned = String(tex ?? "").trim();
    const attrs = { display: display ? "block" : "inline" };

    if (!cleaned) {
      return texEl("math", [], attrs);
    }

    try {
      const tokens = texTokenize(cleaned);
      const parser = texCreateParser(tokens, display);
      const children = parser.parse();
      return texEl("math", children, attrs);
    } catch {
      return texEl("math", [texLeaf("mtext", cleaned, { class: "fc-tex-fallback" })], attrs);
    }
  }

  // --- src/core/problemParser.mjs ---
  /**
   * Zero-dependency Codeforces problem statement parser & fetcher for Forcecode.
   * Works identically in Node (unit tests) and Firefox/Zen chrome (browser.xhtml).
   * Outputs a strict allowlisted AST ({ ns: "xhtml"|"mathml", tag, attrs, children, text })
   * so privileged chrome UI never touches innerHTML on untrusted remote HTML.
   */

  const CF_ORIGIN = "https://codeforces.com";
  const CF_STATEMENT_TIMEOUT_MS = 10000;

  const CF_VOID_TAGS = new Set([
    "area",
    "base",
    "br",
    "col",
    "embed",
    "hr",
    "img",
    "input",
    "link",
    "meta",
    "param",
    "source",
    "track",
    "wbr",
  ]);

  const CF_RAWTEXT_TAGS = new Set(["script", "style", "noscript", "template"]);

  const CF_BLOCK_CLOSES_P = new Set([
    "address",
    "article",
    "aside",
    "blockquote",
    "div",
    "dl",
    "fieldset",
    "figcaption",
    "figure",
    "footer",
    "form",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "header",
    "hr",
    "main",
    "nav",
    "ol",
    "p",
    "pre",
    "section",
    "table",
    "ul",
  ]);

  const CF_NAMED_ENTITIES = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: "\u00A0",
    ndash: "\u2013",
    mdash: "\u2014",
    minus: "\u2212",
    times: "\u00D7",
    le: "\u2264",
    ge: "\u2265",
    ne: "\u2260",
    hellip: "\u2026",
    laquo: "\u00AB",
    raquo: "\u00BB",
    lsquo: "\u2018",
    rsquo: "\u2019",
    ldquo: "\u201C",
    rdquo: "\u201D",
    copy: "\u00A9",
    deg: "\u00B0",
    pm: "\u00B1",
    middot: "\u00B7",
  };

  const CF_ALLOWED_TAGS = new Set([
    "p",
    "div",
    "span",
    "ul",
    "ol",
    "li",
    "pre",
    "code",
    "b",
    "strong",
    "i",
    "em",
    "u",
    "s",
    "del",
    "sub",
    "sup",
    "br",
    "hr",
    "table",
    "thead",
    "tbody",
    "tfoot",
    "tr",
    "th",
    "td",
    "blockquote",
    "img",
    "a",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "center",
  ]);

  const CF_CLASS_MAP = {
    "tex-font-style-bf": "fc-cf-bf",
    "tex-font-style-it": "fc-cf-it",
    "tex-font-style-tt": "fc-cf-tt",
    "tex-font-style-striked": "fc-cf-strike",
    "tex-font-style-underline": "fc-cf-underline",
    "tex-font-style-sl": "fc-cf-it",
    "tex-font-style-sc": "fc-cf-sc",
    "tex-span": "fc-cf-tex-span",
    "tex-formula": "fc-cf-img-formula",
    "tex-graphics": "fc-cf-img",
    "epigraph-text": "fc-cf-epigraph-text",
    "epigraph-source": "fc-cf-epigraph-source",
  };

  const CF_CLOUDFLARE_MARKERS = [
    "just a moment...",
    "enable javascript and cookies to continue",
    "cf-browser-verification",
    "challenges.cloudflare.com",
    "attention required! | cloudflare",
    "checking your browser before accessing",
  ];

  function cfDecodeEntities(str) {
    if (!str || !str.includes("&")) return str || "";
    return str.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, (match, body) => {
      if (body[0] === "#") {
        const code =
          body[1] === "x" || body[1] === "X"
            ? parseInt(body.slice(2), 16)
            : parseInt(body.slice(1), 10);
        if (Number.isFinite(code) && code > 0 && code <= 0x10ffff) {
          try {
            return String.fromCodePoint(code);
          } catch {
            return match;
          }
        }
        return match;
      }
      return Object.prototype.hasOwnProperty.call(CF_NAMED_ENTITIES, body)
        ? CF_NAMED_ENTITIES[body]
        : match;
    });
  }

  function cfParseAttributes(attrText) {
    const attrs = {};
    const re = /([^\s=/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    let m;
    while ((m = re.exec(attrText)) !== null) {
      const name = m[1].toLowerCase();
      const rawVal = m[2] ?? m[3] ?? m[4] ?? "";
      attrs[name] = cfDecodeEntities(rawVal);
    }
    return attrs;
  }

  /**
   * Inert pure-JS HTML parser (handles rawtext script/style, void tags, optional close tags).
   */
  function cfParseHtml(html) {
    const src = String(html || "");
    const root = { type: "element", tag: "#document", attrs: {}, children: [] };
    const stack = [root];
    let i = 0;

    function current() {
      return stack[stack.length - 1];
    }

    function pushText(raw) {
      if (!raw) return;
      const decoded = cfDecodeEntities(raw);
      if (!decoded) return;
      const parent = current();
      const prev = parent.children[parent.children.length - 1];
      if (prev && prev.type === "text") {
        prev.text += decoded;
      } else {
        parent.children.push({ type: "text", text: decoded });
      }
    }

    while (i < src.length) {
      const lt = src.indexOf("<", i);
      if (lt === -1) {
        pushText(src.slice(i));
        break;
      }
      if (lt > i) {
        pushText(src.slice(i, lt));
      }

      // Comment <!-- ... -->
      if (src.startsWith("<!--", lt)) {
        const end = src.indexOf("-->", lt + 4);
        i = end === -1 ? src.length : end + 3;
        continue;
      }

      // Doctype / processing instruction <! ... > or <? ... >
      if (src[lt + 1] === "!" || src[lt + 1] === "?") {
        const end = src.indexOf(">", lt + 2);
        i = end === -1 ? src.length : end + 1;
        continue;
      }

      // Closing tag </tag>
      if (src[lt + 1] === "/") {
        const end = src.indexOf(">", lt + 2);
        if (end === -1) {
          i = src.length;
          break;
        }
        const closeTag = src.slice(lt + 2, end).trim().toLowerCase();
        for (let k = stack.length - 1; k >= 1; k -= 1) {
          if (stack[k].tag === closeTag) {
            stack.length = k;
            break;
          }
        }
        i = end + 1;
        continue;
      }

      // Opening tag <tag ...>
      const tagMatch = /^<([a-zA-Z][a-zA-Z0-9:-]*)/.exec(src.slice(lt));
      if (!tagMatch) {
        pushText("<");
        i = lt + 1;
        continue;
      }

      const tag = tagMatch[1].toLowerCase();
      let j = lt + tagMatch[0].length;
      let quote = null;
      while (j < src.length) {
        const ch = src[j];
        if (quote) {
          if (ch === quote) quote = null;
        } else if (ch === '"' || ch === "'") {
          quote = ch;
        } else if (ch === ">") {
          break;
        }
        j += 1;
      }

      if (j >= src.length) {
        i = src.length;
        break;
      }

      const inner = src.slice(lt + tagMatch[0].length, j);
      const selfClosing = /\/\s*$/.test(inner) || CF_VOID_TAGS.has(tag);
      const attrStr = inner.replace(/\/\s*$/, "").trim();
      const attrs = attrStr ? cfParseAttributes(attrStr) : {};
      i = j + 1;

      // Skip rawtext content of script/style/noscript/template completely
      if (CF_RAWTEXT_TAGS.has(tag)) {
        if (!selfClosing) {
          const closeRe = new RegExp(`</${tag}\\s*>`, "i");
          const rest = src.slice(i);
          const cm = closeRe.exec(rest);
          i = cm ? i + cm.index + cm[0].length : src.length;
        }
        continue;
      }

      // HTML optional end-tag auto-closing
      if (CF_BLOCK_CLOSES_P.has(tag) && current().tag === "p") {
        stack.pop();
      } else if (tag === "li" && current().tag === "li") {
        stack.pop();
      } else if ((tag === "td" || tag === "th") && (current().tag === "td" || current().tag === "th")) {
        stack.pop();
      } else if (tag === "tr" && (current().tag === "td" || current().tag === "th")) {
        stack.pop();
        if (current().tag === "tr") stack.pop();
      } else if (tag === "tr" && current().tag === "tr") {
        stack.pop();
      }

      const node = { type: "element", tag, attrs, children: [] };
      current().children.push(node);
      if (!selfClosing) {
        stack.push(node);
      }
    }

    return root;
  }

  function cfHasClass(node, cls) {
    if (!node || node.type !== "element" || !node.attrs.class) return false;
    return node.attrs.class.split(/\s+/).includes(cls);
  }

  function cfFindFirst(root, predicate) {
    if (!root) return null;
    if (predicate(root)) return root;
    if (!root.children) return null;
    for (const child of root.children) {
      if (child.type === "element") {
        const found = cfFindFirst(child, predicate);
        if (found) return found;
      }
    }
    return null;
  }

  function cfFindAll(root, predicate, out = []) {
    if (!root) return out;
    if (predicate(root)) out.push(root);
    if (root.children) {
      for (const child of root.children) {
        if (child.type === "element") {
          cfFindAll(child, predicate, out);
        }
      }
    }
    return out;
  }

  function cfTextContent(node) {
    if (!node) return "";
    if (node.type === "text") return node.text;
    if (!node.children) return "";
    return node.children.map(cfTextContent).join("");
  }

  function cfTextWithoutClass(node, excludedClass) {
    if (!node) return "";
    if (node.type === "text") return node.text;
    if (node.type === "element" && cfHasClass(node, excludedClass)) return "";
    if (!node.children) return "";
    return node.children.map((c) => cfTextWithoutClass(c, excludedClass)).join("");
  }

  function cfResolveHttpsUrl(rawUrl) {
    const trimmed = String(rawUrl || "").trim();
    if (!trimmed) return null;
    try {
      const resolved = new URL(trimmed, CF_ORIGIN);
      if (resolved.protocol !== "https:") return null;
      return resolved.href;
    } catch {
      return null;
    }
  }

  function cfParseTimeLimitMs(text) {
    const clean = String(text || "").trim().toLowerCase();
    const msMatch = /([\d.]+)\s*(?:ms|millisecond)/i.exec(clean);
    if (msMatch) {
      const val = Number.parseFloat(msMatch[1]);
      if (Number.isFinite(val) && val > 0) return Math.round(val);
    }
    const secMatch = /([\d.]+)\s*(?:s|sec|second)/i.exec(clean);
    if (secMatch) {
      const val = Number.parseFloat(secMatch[1]);
      if (Number.isFinite(val) && val > 0) return Math.round(val * 1000);
    }
    return 2000;
  }

  function cfParseMemoryLimitMb(text) {
    const clean = String(text || "").trim().toLowerCase();
    const gbMatch = /([\d.]+)\s*(?:gb|gigabyte)/i.exec(clean);
    if (gbMatch) {
      const val = Number.parseFloat(gbMatch[1]);
      if (Number.isFinite(val) && val > 0) return Math.round(val * 1024);
    }
    const mbMatch = /([\d.]+)\s*(?:mb|megabyte)/i.exec(clean);
    if (mbMatch) {
      const val = Number.parseFloat(mbMatch[1]);
      if (Number.isFinite(val) && val > 0) return Math.round(val);
    }
    return 256;
  }

  function cfParseIoSpec(text, isInput) {
    const clean = String(text || "").replace(/\s+/g, " ").trim();
    if (!clean) {
      return isInput ? { type: "stdin" } : { type: "stdout" };
    }
    const lower = clean.toLowerCase();
    if (
      lower.includes("standard input") ||
      lower.includes("standard output") ||
      lower === "stdin" ||
      lower === "stdout"
    ) {
      return isInput ? { type: "stdin" } : { type: "stdout" };
    }
    return { type: "file", fileName: clean };
  }

  function cfExtractPreText(preNode) {
    if (!preNode) return "";
    const lineDivs = cfFindAll(preNode, (n) => n.type === "element" && cfHasClass(n, "test-example-line"));
    if (lineDivs.length > 0) {
      const lines = lineDivs.map((div) => cfTextContent(div).replace(/\r\n?/g, "\n"));
      return lines.join("\n").replace(/^\n+|\n+$/g, "");
    }

    // Legacy format: <br> tags or raw newlines inside <pre>
    function walkPre(n) {
      if (n.type === "text") return n.text;
      if (n.type === "element") {
        if (n.tag === "br") return "\n";
        const inner = (n.children || []).map(walkPre).join("");
        if (n.tag === "div" || n.tag === "p") return `${inner}\n`;
        return inner;
      }
      return "";
    }

    return walkPre(preNode)
      .replace(/\r\n?/g, "\n")
      .replace(/^\n+/, "")
      .replace(/\n+$/, "");
  }

  function cfExtractSamples(problemStatementNode) {
    const samples = [];
    const sampleTestsRoot = cfFindFirst(
      problemStatementNode,
      (n) => n.type === "element" && cfHasClass(n, "sample-tests")
    );
    if (!sampleTestsRoot) return samples;

    const sampleBlocks = cfFindAll(
      sampleTestsRoot,
      (n) => n.type === "element" && cfHasClass(n, "sample-test")
    );

    for (const block of sampleBlocks) {
      const inputs = cfFindAll(block, (n) => n.type === "element" && cfHasClass(n, "input"));
      const outputs = cfFindAll(block, (n) => n.type === "element" && cfHasClass(n, "output"));
      const count = Math.max(inputs.length, outputs.length);

      for (let idx = 0; idx < count; idx += 1) {
        const inPre = inputs[idx] ? cfFindFirst(inputs[idx], (n) => n.tag === "pre") : null;
        const outPre = outputs[idx] ? cfFindFirst(outputs[idx], (n) => n.tag === "pre") : null;
        const inputText = inPre ? cfExtractPreText(inPre) : "";
        const outputText = outPre ? cfExtractPreText(outPre) : "";
        samples.push({ input: inputText, output: outputText });
      }
    }

    return samples;
  }

  /**
   * Split plain text containing Codeforces $$$$$$...$$$$$$ (display) and $$$...$$$ (inline)
   * math delimiters into safe XHTML text nodes and MathML AST nodes.
   */
  function cfSplitMathText(text) {
    const src = String(text || "");
    if (!src.includes("$$$")) {
      return src ? [{ ns: "xhtml", tag: "#text", attrs: {}, text: src }] : [];
    }

    const out = [];
    const re = /\$\$\$\$\$\$([\s\S]+?)\$\$\$\$\$\$|\$\$\$([\s\S]+?)\$\$\$/g;
    let lastIdx = 0;
    let match;

    while ((match = re.exec(src)) !== null) {
      if (match.index > lastIdx) {
        out.push({
          ns: "xhtml",
          tag: "#text",
          attrs: {},
          text: src.slice(lastIdx, match.index),
        });
      }
      const isDisplay = match[1] !== undefined;
      const tex = isDisplay ? match[1] : match[2];
      out.push(texToMathml(tex, { display: isDisplay }));
      lastIdx = re.lastIndex;
    }

    if (lastIdx < src.length) {
      out.push({
        ns: "xhtml",
        tag: "#text",
        attrs: {},
        text: src.slice(lastIdx),
      });
    }

    return out;
  }

  function cfSanitizeNode(node, insidePre = false) {
    if (!node) return [];

    if (node.type === "text") {
      if (insidePre) {
        return [{ ns: "xhtml", tag: "#text", attrs: {}, text: node.text }];
      }
      return cfSplitMathText(node.text);
    }

    if (node.type !== "element") return [];

    const tag = node.tag;

    // Drop dangerous / unsupported containers completely
    if (
      tag === "script" ||
      tag === "style" ||
      tag === "iframe" ||
      tag === "object" ||
      tag === "embed" ||
      tag === "svg" ||
      tag === "form" ||
      tag === "input" ||
      tag === "button"
    ) {
      return [];
    }

    // Skip section-title inside sections since we hoist it into section.title
    if (cfHasClass(node, "section-title")) {
      return [];
    }

    const nextInsidePre = insidePre || tag === "pre" || tag === "code";

    // Unwrap unknown non-dangerous wrapper tags into their sanitized children
    if (!CF_ALLOWED_TAGS.has(tag)) {
      const flat = [];
      for (const child of node.children || []) {
        flat.push(...cfSanitizeNode(child, nextInsidePre));
      }
      return flat;
    }

    const safeTag = tag === "center" ? "div" : tag;
    const safeAttrs = {};

    // Map allowlisted CF classes to safe fc-cf-* classes
    const mappedClasses = [];
    if (tag === "center") mappedClasses.push("fc-cf-center");
    if (node.attrs.class) {
      for (const cls of node.attrs.class.split(/\s+/)) {
        if (CF_CLASS_MAP[cls] && !mappedClasses.includes(CF_CLASS_MAP[cls])) {
          mappedClasses.push(CF_CLASS_MAP[cls]);
        }
      }
    }
    if (mappedClasses.length > 0) {
      safeAttrs.class = mappedClasses.join(" ");
    }

    if (safeTag === "img") {
      const resolved = cfResolveHttpsUrl(node.attrs.src);
      if (!resolved) return [];
      safeAttrs.src = resolved;
      if (node.attrs.alt) safeAttrs.alt = node.attrs.alt;
      safeAttrs.referrerpolicy = "no-referrer";
      return [{ ns: "xhtml", tag: "img", attrs: safeAttrs, children: [] }];
    }

    if (safeTag === "a") {
      const resolved = cfResolveHttpsUrl(node.attrs.href);
      if (resolved) {
        safeAttrs.href = resolved;
        safeAttrs.rel = "noopener noreferrer";
      }
    }

    if (safeTag === "td" || safeTag === "th") {
      const colspan = Number.parseInt(node.attrs.colspan, 10);
      const rowspan = Number.parseInt(node.attrs.rowspan, 10);
      if (Number.isFinite(colspan) && colspan > 1 && colspan <= 20) {
        safeAttrs.colspan = String(colspan);
      }
      if (Number.isFinite(rowspan) && rowspan > 1 && rowspan <= 50) {
        safeAttrs.rowspan = String(rowspan);
      }
    }

    if (safeTag === "br" || safeTag === "hr") {
      return [{ ns: "xhtml", tag: safeTag, attrs: safeAttrs, children: [] }];
    }

    const children = [];
    for (const child of node.children || []) {
      children.push(...cfSanitizeNode(child, nextInsidePre));
    }

    return [{ ns: "xhtml", tag: safeTag, attrs: safeAttrs, children }];
  }

  function cfHasMeaningfulContent(nodes) {
    for (const n of nodes || []) {
      if (n.tag === "#text" && n.text && n.text.trim()) return true;
      if (n.tag === "img" || n.ns === "mathml") return true;
      if (n.children && cfHasMeaningfulContent(n.children)) return true;
    }
    return false;
  }

  function cfExtractSectionTitle(sectionNode, fallbackTitle) {
    const titleEl = cfFindFirst(
      sectionNode,
      (n) => n.type === "element" && cfHasClass(n, "section-title")
    );
    const text = titleEl ? cfTextContent(titleEl).replace(/\s+/g, " ").trim() : "";
    return text || fallbackTitle;
  }

  function cfExtractContestGroup(doc, fallbackGroup) {
    const rtable = cfFindFirst(doc, (n) => n.type === "element" && cfHasClass(n, "rtable"));
    if (rtable) {
      const link = cfFindFirst(rtable, (n) => n.type === "element" && n.tag === "a");
      const contestName = link ? cfTextContent(link).replace(/\s+/g, " ").trim() : "";
      if (contestName) return `Codeforces - ${contestName}`;
    }
    return fallbackGroup || "Codeforces";
  }

  /**
   * Detect Cloudflare challenge / anti-bot HTML pages.
   * @param {string} html
   * @param {number} [status]
   * @param {string} [cfMitigatedHeader]
   * @returns {boolean}
   */
  function isCloudflareChallenge(html, status = 200, cfMitigatedHeader = "") {
    if (String(cfMitigatedHeader || "").toLowerCase().includes("challenge")) {
      return true;
    }
    const lower = String(html || "").toLowerCase();
    if ((status === 403 || status === 503) && lower.includes("cloudflare")) {
      return true;
    }
    for (const marker of CF_CLOUDFLARE_MARKERS) {
      if (lower.includes(marker)) return true;
    }
    return false;
  }

  /**
   * Parse a Codeforces problem HTML page into a safe structured problem object.
   * Returns null if `.problem-statement` is not found in the HTML.
   *
   * @param {string} html
   * @param {{ contestId?: number, index?: string, name?: string, group?: string, url?: string }} [problemMeta]
   */
  function parseProblemStatement(html, problemMeta = {}) {
    const doc = cfParseHtml(html);
    const root = cfFindFirst(
      doc,
      (n) => n.type === "element" && cfHasClass(n, "problem-statement")
    );
    if (!root) return null;

    const header = cfFindFirst(root, (n) => n.type === "element" && cfHasClass(n, "header"));
    const titleNode = header
      ? cfFindFirst(header, (n) => n.type === "element" && cfHasClass(n, "title"))
      : null;
    const timeNode = header
      ? cfFindFirst(header, (n) => n.type === "element" && cfHasClass(n, "time-limit"))
      : null;
    const memNode = header
      ? cfFindFirst(header, (n) => n.type === "element" && cfHasClass(n, "memory-limit"))
      : null;
    const inFileNode = header
      ? cfFindFirst(header, (n) => n.type === "element" && cfHasClass(n, "input-file"))
      : null;
    const outFileNode = header
      ? cfFindFirst(header, (n) => n.type === "element" && cfHasClass(n, "output-file"))
      : null;

    const rawTitle = titleNode ? cfTextContent(titleNode).replace(/\s+/g, " ").trim() : "";
    const key = problemKey(problemMeta) || "";
    const name = rawTitle || problemMeta.name || key || "Codeforces Problem";
    const url = problemMeta.url || problemUrl(problemMeta);
    const group = cfExtractContestGroup(doc, problemMeta.group);

    const timeText = timeNode ? cfTextWithoutClass(timeNode, "property-title") : "";
    const memText = memNode ? cfTextWithoutClass(memNode, "property-title") : "";
    const inFileText = inFileNode ? cfTextWithoutClass(inFileNode, "property-title") : "";
    const outFileText = outFileNode ? cfTextWithoutClass(outFileNode, "property-title") : "";

    const timeLimitMs = cfParseTimeLimitMs(timeText);
    const memoryLimitMb = cfParseMemoryLimitMb(memText);
    const input = cfParseIoSpec(inFileText, true);
    const output = cfParseIoSpec(outFileText, false);
    const samples = cfExtractSamples(root);

    const sections = [];
    let interactive = false;

    for (const child of root.children || []) {
      if (child.type !== "element") continue;
      if (cfHasClass(child, "header") || cfHasClass(child, "sample-tests")) continue;

      let kind = "statement";
      let title = "";

      if (cfHasClass(child, "epigraph")) {
        kind = "epigraph";
        title = "";
      } else if (cfHasClass(child, "input-specification")) {
        kind = "input";
        title = cfExtractSectionTitle(child, "Input");
      } else if (cfHasClass(child, "output-specification")) {
        kind = "output";
        title = cfExtractSectionTitle(child, "Output");
      } else if (cfHasClass(child, "interaction")) {
        kind = "interaction";
        title = cfExtractSectionTitle(child, "Interaction");
        interactive = true;
      } else if (cfHasClass(child, "scoring")) {
        kind = "scoring";
        title = cfExtractSectionTitle(child, "Scoring");
      } else if (cfHasClass(child, "note")) {
        kind = "note";
        title = cfExtractSectionTitle(child, "Note");
      } else {
        kind = "statement";
        title = cfExtractSectionTitle(child, "");
      }

      const sanitizedChildren = [];
      for (const sub of child.children || []) {
        sanitizedChildren.push(...cfSanitizeNode(sub, false));
      }

      if (cfHasMeaningfulContent(sanitizedChildren)) {
        sections.push({ kind, title, nodes: sanitizedChildren });
      }
    }

    // Secondary interactive heuristic: some older CF interactive problems omit .interaction class
    if (!interactive) {
      const rawStatementText = cfTextContent(root).toLowerCase();
      if (
        rawStatementText.includes("this is an interactive problem") ||
        rawStatementText.includes("this is an interactive task")
      ) {
        interactive = true;
      }
    }

    return {
      key,
      contestId: problemMeta.contestId ?? null,
      index: problemMeta.index ? String(problemMeta.index).trim().toUpperCase() : "",
      name,
      group,
      url,
      timeLimitMs,
      memoryLimitMb,
      interactive,
      input,
      output,
      samples,
      sections,
    };
  }

  function cfCreateTimeoutSignal(timeoutMs) {
    if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
      return AbortSignal.timeout(timeoutMs);
    }
    return undefined;
  }

  /**
   * Fetch and parse a Codeforces problem statement with graceful Cloudflare/403/timeout handling.
   * @param {{ contestId: number, index: string, name?: string }} problem
   * @param {typeof fetch} [fetchFn]
   * @param {{ timeoutMs?: number }} [options]
   */
  async function fetchProblemStatement(
    problem,
    fetchFn = globalThis.fetch,
    options = {}
  ) {
    if (!problem || problem.contestId == null || !problem.index) {
      return {
        ok: false,
        cloudflare: false,
        error: "Invalid problem metadata.",
      };
    }

    const url = problemUrl(problem);
    const timeoutMs = Number.isFinite(options.timeoutMs)
      ? options.timeoutMs
      : CF_STATEMENT_TIMEOUT_MS;

    try {
      const fetchOpts = {
        credentials: "include",
        cache: "no-store",
      };
      const signal = cfCreateTimeoutSignal(timeoutMs);
      if (signal) fetchOpts.signal = signal;

      const res = await fetchFn(url, fetchOpts);
      const html = await res.text();
      const cfMitigated =
        typeof res.headers?.get === "function" ? res.headers.get("cf-mitigated") || "" : "";

      if (res.status === 429) {
        return {
          ok: false,
          cloudflare: false,
          rateLimited: true,
          status: 429,
          error: "Codeforces rate limit reached. Please try again in a moment.",
        };
      }

      if (isCloudflareChallenge(html, res.status, cfMitigated)) {
        return {
          ok: false,
          cloudflare: true,
          status: res.status,
          error: "Codeforces requires a browser check to load this statement.",
        };
      }

      if (!res.ok) {
        return {
          ok: false,
          cloudflare: false,
          status: res.status,
          error: `Codeforces returned HTTP ${res.status}.`,
        };
      }

      const statement = parseProblemStatement(html, { ...problem, url });
      if (!statement) {
        return {
          ok: false,
          cloudflare: false,
          status: res.status,
          error: "Problem statement was not found in the Codeforces response.",
        };
      }

      return {
        ok: true,
        cloudflare: false,
        status: res.status,
        statement,
      };
    } catch (err) {
      const isTimeout = err?.name === "TimeoutError" || err?.name === "AbortError";
      return {
        ok: false,
        cloudflare: false,
        error: isTimeout
          ? "Timed out while loading problem statement from Codeforces."
          : `Failed to fetch problem statement: ${err?.message || String(err)}`,
      };
    }
  }

  // --- src/core/vscodeCph.mjs ---
  /**
   * Pure ESM VS Code URI + Competitive Programming Helper (CPH) integration helpers.
   * Zero external dependencies; compatible with both Node unit tests and Firefox/Zen chrome runtime.
   */

  const CPH_DEFAULT_PORT = 27121;
  const CPH_DEFAULT_TIMEOUT_MS = 45000;
  const CPH_DEFAULT_INTERVAL_MS = 750;
  const CPH_DEFAULT_ATTEMPT_TIMEOUT_MS = 1500;

  function _generateBatchUuid() {
    if (typeof globalThis.crypto?.randomUUID === "function") {
      return globalThis.crypto.randomUUID();
    }
    // Fallback RFC4122 v4-like UUID if crypto.randomUUID is unavailable
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (ch) => {
      const r = Math.floor(Math.random() * 16);
      const v = ch === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function _toJavaTaskClass(name) {
    const cleaned = String(name || "")
      .replace(/[^A-Za-z0-9]+/g, " ")
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join("");
    if (!cleaned) return "Task";
    return /^[0-9]/.test(cleaned) ? `Task${cleaned}` : cleaned;
  }

  function _ensureTrailingNewline(value) {
    const str = String(value ?? "").replace(/\r\n/g, "\n");
    if (!str) return "";
    return str.endsWith("\n") ? str : `${str}\n`;
  }

  function _normalizeIoSpec(spec, defaultType) {
    if (
      spec &&
      typeof spec === "object" &&
      spec.type === "file" &&
      typeof spec.fileName === "string" &&
      spec.fileName.trim()
    ) {
      return {
        type: "file",
        fileName: spec.fileName.trim(),
      };
    }
    return { type: defaultType };
  }

  function _normalizePort(port) {
    const parsed = Number.parseInt(String(port ?? ""), 10);
    if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 65535) {
      return parsed;
    }
    return CPH_DEFAULT_PORT;
  }

  /**
   * Normalizes a local Windows filesystem path into a VS Code URI (`vscode://file/D:/...`).
   * Returns an empty string if the path is empty, invalid, lacks a drive prefix, or contains traversal segments.
   */
  function buildVscodeFileUri(localPath) {
    if (typeof localPath !== "string") return "";
    const trimmed = localPath.trim();
    if (!trimmed || /[\x00-\x1f]/.test(trimmed)) return "";

    let normalized = trimmed.replace(/\\/g, "/").replace(/\/{2,}/g, "/");
    if (!/^[A-Za-z]:\//.test(normalized)) {
      return "";
    }

    // Strip trailing slashes unless it's literally a drive root like "D:/"
    if (normalized.length > 3) {
      normalized = normalized.replace(/\/+$/, "");
    }

    const parts = normalized.split("/");
    const drive = parts[0]; // e.g. "D:"
    const rest = parts.slice(1).filter((seg) => seg.length > 0);

    for (const seg of rest) {
      if (seg === "." || seg === "..") {
        return "";
      }
    }

    if (rest.length === 0) {
      return `vscode://file/${drive}/`;
    }

    const encoded = rest.map((seg) => encodeURIComponent(seg)).join("/");
    return `vscode://file/${drive}/${encoded}`;
  }

  /**
   * Produces a safe `${contestId}${index}.cpp` filename strictly matching `^[A-Za-z0-9_-]+\.cpp$`.
   */
  function sanitizeProblemFilename(problem) {
    const rawContest =
      problem && problem.contestId != null
        ? String(problem.contestId).replace(/[^A-Za-z0-9_-]/g, "")
        : "";
    const rawIndex =
      problem && problem.index != null
        ? String(problem.index).trim().toUpperCase().replace(/[^A-Za-z0-9_-]/g, "")
        : "";

    let base = `${rawContest}${rawIndex}`;
    if (!base && problem && typeof problem.name === "string") {
      base = problem.name.replace(/[^A-Za-z0-9_-]+/g, "_").replace(/^_+|_+$/g, "");
    }
    if (!base) {
      base = "solution";
    }

    return `${base}.cpp`;
  }

  /**
   * Builds the exact Competitive Companion JSON payload expected by CPH (`POST http://127.0.0.1:27121/`).
   * Works cleanly even when `parsedStatement` is null or partial.
   */
  function buildCphPayload(parsedStatement, problemMeta, options = {}) {
    const stmt = parsedStatement && typeof parsedStatement === "object" ? parsedStatement : null;
    const meta = problemMeta && typeof problemMeta === "object" ? problemMeta : null;

    const key = problemKey(meta) || (stmt?.key ? String(stmt.key) : "");
    const fallbackName =
      meta?.index && meta?.name
        ? `${String(meta.index).trim().toUpperCase()}. ${meta.name}`
        : meta?.name || key || "Codeforces Problem";

    const name =
      typeof stmt?.name === "string" && stmt.name.trim() ? stmt.name.trim() : fallbackName;
    const group =
      typeof stmt?.group === "string" && stmt.group.trim()
        ? stmt.group.trim()
        : "Codeforces - Problemset";
    const url =
      typeof stmt?.url === "string" && stmt.url.trim()
        ? stmt.url.trim()
        : problemUrl(meta);

    const rawTime = Number(stmt?.timeLimitMs ?? stmt?.timeLimit);
    const timeLimit =
      Number.isFinite(rawTime) && rawTime > 0 ? Math.round(rawTime) : 2000;

    const rawMemory = Number(stmt?.memoryLimitMb ?? stmt?.memoryLimit);
    const memoryLimit =
      Number.isFinite(rawMemory) && rawMemory > 0 ? Math.round(rawMemory) : 256;

    const rawSamples = Array.isArray(stmt?.samples)
      ? stmt.samples
      : Array.isArray(stmt?.tests)
      ? stmt.tests
      : [];

    const tests = rawSamples
      .filter((t) => t && typeof t === "object")
      .map((t) => ({
        input: _ensureTrailingNewline(t.input),
        output: _ensureTrailingNewline(t.output),
      }));

    const batchId =
      typeof options.batchId === "string" && options.batchId.trim()
        ? options.batchId.trim()
        : _generateBatchUuid();

    return {
      name,
      group,
      url,
      interactive: Boolean(stmt?.interactive),
      memoryLimit,
      timeLimit,
      tests,
      testType: "single",
      input: _normalizeIoSpec(stmt?.input, "stdin"),
      output: _normalizeIoSpec(stmt?.output, "stdout"),
      languages: {
        java: {
          mainClass: "Main",
          taskClass: _toJavaTaskClass(name),
        },
      },
      batch: {
        id: batchId,
        size: 1,
      },
    };
  }

  function _sleepAbortable(ms, signal) {
    if (signal?.aborted) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (signal) {
          try {
            signal.removeEventListener("abort", onAbort);
          } catch {}
        }
        resolve();
      };
      const onAbort = () => finish();
      const timer = setTimeout(finish, Math.max(0, ms));
      if (signal) {
        signal.addEventListener("abort", onAbort, { once: true });
      }
    });
  }

  function _createAttemptAbortControl(outerSignal, attemptTimeoutMs) {
    if (typeof AbortController !== "function") {
      return { signal: outerSignal, cleanup: () => {} };
    }
    const controller = new AbortController();
    const onOuterAbort = () => {
      try {
        controller.abort(outerSignal?.reason);
      } catch {}
    };

    if (outerSignal?.aborted) {
      onOuterAbort();
      return { signal: controller.signal, cleanup: () => {} };
    }

    if (outerSignal) {
      outerSignal.addEventListener("abort", onOuterAbort, { once: true });
    }

    let timer = null;
    if (Number.isFinite(attemptTimeoutMs) && attemptTimeoutMs > 0) {
      timer = setTimeout(() => {
        try {
          controller.abort(new Error(`CPH attempt timed out after ${attemptTimeoutMs}ms`));
        } catch {}
      }, attemptTimeoutMs);
    }

    const cleanup = () => {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      if (outerSignal) {
        try {
          outerSignal.removeEventListener("abort", onOuterAbort);
        } catch {}
      }
    };

    return { signal: controller.signal, cleanup };
  }

  /**
   * Retries POSTing a Competitive Companion JSON payload to CPH on localhost until it succeeds, is aborted, or times out.
   */
  async function postToCphWithRetry(payload, options = {}) {
    const port = _normalizePort(options.port);
    const host =
      typeof options.host === "string" && options.host.trim()
        ? options.host.trim()
        : "127.0.0.1";
    const fetchFn = typeof options.fetchFn === "function" ? options.fetchFn : globalThis.fetch;
    const timeoutMs =
      Number.isFinite(options.timeoutMs) && options.timeoutMs >= 0
        ? options.timeoutMs
        : CPH_DEFAULT_TIMEOUT_MS;
    const intervalMs =
      Number.isFinite(options.intervalMs) && options.intervalMs > 0
        ? options.intervalMs
        : CPH_DEFAULT_INTERVAL_MS;
    const attemptTimeoutMs =
      Number.isFinite(options.attemptTimeoutMs) && options.attemptTimeoutMs > 0
        ? options.attemptTimeoutMs
        : CPH_DEFAULT_ATTEMPT_TIMEOUT_MS;
    const signal = options.signal || null;
    const onProgress = typeof options.onProgress === "function" ? options.onProgress : null;
    const customSleepFn = typeof options.sleepFn === "function" ? options.sleepFn : null;
    const nowFn = typeof options.nowFn === "function" ? options.nowFn : () => Date.now();

    if (typeof fetchFn !== "function") {
      return { ok: false, aborted: false, error: "fetch is not available", attempts: 0 };
    }

    if (signal?.aborted) {
      return { ok: false, aborted: true, attempts: 0 };
    }

    const endpoint = `http://${host}:${port}/`;
    const body = JSON.stringify(payload);
    const startMs = nowFn();
    let attempts = 0;
    let lastError = "";

    while (true) {
      if (signal?.aborted) {
        return { ok: false, aborted: true, attempts };
      }

      attempts += 1;
      const attemptControl = _createAttemptAbortControl(signal, attemptTimeoutMs);
      try {
        const res = await fetchFn(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body,
          signal: attemptControl.signal,
        });

        if (signal?.aborted) {
          return { ok: false, aborted: true, attempts };
        }

        if (res && (res.ok || (res.status >= 200 && res.status < 300))) {
          return { ok: true, attempts, status: res.status ?? 200 };
        }
        lastError = `CPH returned HTTP ${res?.status ?? "unknown"}`;
      } catch (err) {
        if (signal?.aborted) {
          return { ok: false, aborted: true, attempts };
        }
        lastError = err?.message || String(err);
      } finally {
        attemptControl.cleanup();
      }

      const elapsedMs = Math.max(0, nowFn() - startMs);
      const remainingMs = Math.max(0, timeoutMs - elapsedMs);

      if (onProgress) {
        try {
          onProgress({ elapsedMs, remainingMs, attempts });
        } catch {}
      }

      if (remainingMs <= 0) {
        return {
          ok: false,
          aborted: false,
          error: lastError || "Timed out waiting for CPH",
          attempts,
        };
      }

      const waitMs = Math.min(intervalMs, remainingMs);
      if (customSleepFn) {
        await customSleepFn(waitMs, signal);
      } else {
        await _sleepAbortable(waitMs, signal);
      }

      if (signal?.aborted) {
        return { ok: false, aborted: true, attempts };
      }
    }
  }

  /**
   * Returns user template content (if non-empty) or a minimal C++20 starter for the IOUtils fallback.
   */
  function buildFallbackCppContent(problem, templateContent = "") {
    if (typeof templateContent === "string" && templateContent.trim().length > 0) {
      return templateContent;
    }

    const key = problemKey(problem);
    const title = problem?.name ? `${key ? `${key} - ` : ""}${problem.name}` : key || "Codeforces Problem";
    const ratingSuffix = Number.isFinite(problem?.rating) ? ` (${problem.rating})` : "";
    const url = problemUrl(problem);

    return [
      `// ${title}${ratingSuffix}`,
      `// ${url}`,
      "",
      "#include <bits/stdc++.h>",
      "using namespace std;",
      "",
      "int main() {",
      "    ios::sync_with_stdio(false);",
      "    cin.tie(nullptr);",
      "",
      "    ",
      "    return 0;",
      "}",
      "",
    ].join("\n");
  }

  // --- src/core/dailyProblem.mjs ---
  /**
   * Daily Codeforces Problem lifecycle, midnight rollover, streak math, and reroll helper.
   */

  const MAX_REROLLS = 1;

  function getLocalDateKey(nowDate = new Date()) {
    const y = nowDate.getFullYear();
    const m = String(nowDate.getMonth() + 1).padStart(2, "0");
    const d = String(nowDate.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function getPreviousLocalDateKey(dateKey) {
    const [y, m, d] = String(dateKey).split("-").map(Number);
    const prev = new Date(y, m - 1, d - 1);
    return getLocalDateKey(prev);
  }

  function getStartOfLocalDaySec(nowDate = new Date()) {
    const start = new Date(
      nowDate.getFullYear(),
      nowDate.getMonth(),
      nowDate.getDate(),
      0,
      0,
      0,
      0
    );
    return Math.floor(start.getTime() / 1000);
  }

  function createInitialDailyState(nowDate = new Date()) {
    return {
      dateKey: getLocalDateKey(nowDate),
      problem: null,
      assignedAtSec: 0,
      completed: false,
      completedAtSec: 0,
      rerollsUsed: 0,
      excludedKeys: [],
      currentStreak: 0,
      bestStreak: 0,
      lastCompletedDate: null,
    };
  }

  function ensureDailyRollover(dailyState, nowDate = new Date()) {
    const todayKey = getLocalDateKey(nowDate);
    const yesterdayKey = getPreviousLocalDateKey(todayKey);

    const prev = dailyState || createInitialDailyState(nowDate);
    const streakStillAlive =
      prev.lastCompletedDate === todayKey || prev.lastCompletedDate === yesterdayKey;

    if (prev.dateKey === todayKey) {
      if (!streakStillAlive && prev.currentStreak !== 0) {
        return {
          daily: { ...prev, currentStreak: 0 },
          rolledOver: false,
        };
      }
      return { daily: prev, rolledOver: false };
    }

    return {
      daily: {
        dateKey: todayKey,
        problem: null,
        assignedAtSec: 0,
        completed: false,
        completedAtSec: 0,
        rerollsUsed: 0,
        excludedKeys: [],
        currentStreak: streakStillAlive ? prev.currentStreak : 0,
        bestStreak: prev.bestStreak || 0,
        lastCompletedDate: prev.lastCompletedDate || null,
      },
      rolledOver: true,
    };
  }

  function markDailyCompleted(dailyState, nowDate = new Date()) {
    const { daily } = ensureDailyRollover(dailyState, nowDate);
    const todayKey = getLocalDateKey(nowDate);
    const yesterdayKey = getPreviousLocalDateKey(todayKey);
    const nowSec = Math.floor(nowDate.getTime() / 1000);

    if (daily.completed && daily.lastCompletedDate === todayKey) {
      return daily;
    }

    const nextStreak =
      daily.lastCompletedDate === yesterdayKey ? (daily.currentStreak || 0) + 1 : 1;
    const nextBest = Math.max(daily.bestStreak || 0, nextStreak);

    return {
      ...daily,
      completed: true,
      completedAtSec: nowSec,
      currentStreak: nextStreak,
      bestStreak: nextBest,
      lastCompletedDate: todayKey,
    };
  }

  function canReroll(entry, maxRerolls = MAX_REROLLS) {
    if (!entry) return false;
    return (entry.rerollsUsed || 0) < maxRerolls;
  }

  function applyReroll(entry, newProblem, nowSec) {
    if (!canReroll(entry)) {
      throw new Error("No rerolls remaining");
    }
    const excluded = Array.isArray(entry.excludedKeys) ? [...entry.excludedKeys] : [];
    const oldKey = problemKey(entry.problem);
    if (oldKey && !excluded.includes(oldKey)) {
      excluded.push(oldKey);
    }
    return {
      ...entry,
      problem: newProblem,
      assignedAtSec: nowSec,
      rerollsUsed: (entry.rerollsUsed || 0) + 1,
      excludedKeys: excluded,
    };
  }

  // --- src/core/heatMeter.mjs ---
  /**
   * Heat Meter v2 — Activity-gated, scroll-aware, session-momentum, and dwell-gated re-check engine.
   */

  const EMERGENCY_PHRASE = "I am pausing Forcecode for an urgent non-social task";
  const EMERGENCY_WAIT_SECONDS = 60;
  const EMERGENCY_PAUSE_MS = 15 * 60 * 1000;

  const HEAT_RATES = Object.freeze({
    reading: 0.35, // < 150px scroll in 15s (reading 1 post or typing in FB floating chat)
    quickRest: 0.7, // first 2 min of active scrolling
    scrolling: 1.0, // minutes 2-5 of active scrolling
    trance: 1.35, // 5+ min continuous active scrolling
    reels: 2.2, // Reels / Watch short-form video base
    flicking: 3.0, // Reels / Watch rapid flicking (>= 3 switches/min)
  });

  const DEFAULT_CONFIG = Object.freeze({
    handle: "",
    dailyEnabled: true,
    dailyMinRating: 1800,
    dailyMaxRating: 2200,
    lockMinRating: 1600,
    lockMaxRating: 2000,
    maxMinutes: 10,
    idleSeconds: 30,
    cooldownDelaySeconds: 60,
    cooldownRateFactor: 0.5,
    // Dwell-gated compulsive re-check (stricter preset: >= 10s active OR >= 800px scroll)
    recheckWindowMs: 30 * 60 * 1000,
    recheckAwayThresholdMs: 15 * 1000,
    recheckCommitSeconds: 10,
    recheckCommitScrollPx: 800,
    recheckFreeVisits: 2,
    recheckSpikeSchedule: [6, 10, 14], // visit 3: +6, visit 4: +10, visit 5+: +14
    // Scroll & momentum thresholds
    readingScrollThresholdPx: 150,
    quickRestMaxSeconds: 120,
    tranceMinSeconds: 300,
    rapidFlickSwitchesPerMin: 3,
    // Feature flags
    exemptDMs: true,
    reelsMultiplier: true,
    recheckPenalty: true,
    escalateRating: true,
    allowlist: [],
    guardSettings: false,
    debugEnabled: false,
  });

  function normalizeConfig(partial = {}) {
    const clampNum = (val, fallback, min, max) => {
      const n = Number(val);
      if (!Number.isFinite(n)) return fallback;
      return Math.min(max, Math.max(min, n));
    };

    const rawDailyMin = clampNum(partial.dailyMinRating, DEFAULT_CONFIG.dailyMinRating, 800, 3500);
    const rawDailyMax = clampNum(partial.dailyMaxRating, DEFAULT_CONFIG.dailyMaxRating, 800, 3500);
    const rawLockMin = clampNum(partial.lockMinRating, DEFAULT_CONFIG.lockMinRating, 800, 3500);
    const rawLockMax = clampNum(partial.lockMaxRating, DEFAULT_CONFIG.lockMaxRating, 800, 3500);

    return {
      ...DEFAULT_CONFIG,
      ...partial,
      handle: String(partial.handle ?? DEFAULT_CONFIG.handle).trim(),
      dailyEnabled:
        partial.dailyEnabled !== undefined
          ? Boolean(partial.dailyEnabled)
          : DEFAULT_CONFIG.dailyEnabled,
      dailyMinRating: Math.min(rawDailyMin, rawDailyMax),
      dailyMaxRating: Math.max(rawDailyMin, rawDailyMax),
      lockMinRating: Math.min(rawLockMin, rawLockMax),
      lockMaxRating: Math.max(rawLockMin, rawLockMax),
      maxMinutes: clampNum(partial.maxMinutes, DEFAULT_CONFIG.maxMinutes, 0.25, 180),
      idleSeconds: clampNum(partial.idleSeconds, DEFAULT_CONFIG.idleSeconds, 5, 600),
      cooldownDelaySeconds: clampNum(
        partial.cooldownDelaySeconds,
        DEFAULT_CONFIG.cooldownDelaySeconds,
        0,
        600
      ),
      cooldownRateFactor: clampNum(
        partial.cooldownRateFactor,
        DEFAULT_CONFIG.cooldownRateFactor,
        0.1,
        5
      ),
      recheckCommitSeconds: clampNum(
        partial.recheckCommitSeconds,
        DEFAULT_CONFIG.recheckCommitSeconds,
        1,
        120
      ),
      recheckCommitScrollPx: clampNum(
        partial.recheckCommitScrollPx,
        DEFAULT_CONFIG.recheckCommitScrollPx,
        100,
        10000
      ),
      exemptDMs:
        partial.exemptDMs !== undefined ? Boolean(partial.exemptDMs) : DEFAULT_CONFIG.exemptDMs,
      reelsMultiplier:
        partial.reelsMultiplier !== undefined
          ? Boolean(partial.reelsMultiplier)
          : DEFAULT_CONFIG.reelsMultiplier,
      recheckPenalty:
        partial.recheckPenalty !== undefined
          ? Boolean(partial.recheckPenalty)
          : DEFAULT_CONFIG.recheckPenalty,
      escalateRating:
        partial.escalateRating !== undefined
          ? Boolean(partial.escalateRating)
          : DEFAULT_CONFIG.escalateRating,
      guardSettings:
        partial.guardSettings !== undefined
          ? Boolean(partial.guardSettings)
          : DEFAULT_CONFIG.guardSettings,
      debugEnabled:
        partial.debugEnabled !== undefined
          ? Boolean(partial.debugEnabled)
          : DEFAULT_CONFIG.debugEnabled,
    };
  }

  function createInitialState(nowDate = new Date()) {
    const dateKey = getLocalDateKey(nowDate);
    return {
      version: 2,
      dateKey,
      heat: 0,
      inactiveSeconds: 0,
      continuousScrollSeconds: 0,
      wasOnFeed: false,
      lastLeftFeedAtMs: 0,
      pendingVisitActiveSec: 0,
      pendingVisitScrollPx: 0,
      pendingVisitCommitted: false,
      lastBehavior: { behavior: "idle", label: "Idle", multiplier: 0 },
      recentVisitTimestamps: [],
      locksCompletedToday: 0,
      emergencyPausesToday: 0,
      daily: createInitialDailyState(nowDate),
      lock: {
        active: false,
        problem: null,
        assignedAtSec: 0,
        rerollsUsed: 0,
        excludedKeys: [],
        emergencyPauseUntilMs: 0,
      },
    };
  }

  function getEffectiveMode(state, config, nowMs = Date.now()) {
    if (!config.handle) return "setup";
    if (state.lock?.active) {
      if (state.lock.emergencyPauseUntilMs && nowMs < state.lock.emergencyPauseUntilMs) {
        return "emergency_pause";
      }
      return "hard_focus_lock";
    }
    if (config.dailyEnabled && !state.daily?.completed) {
      return "daily_gate";
    }
    return "active";
  }

  function getHeatZone(heat) {
    if (heat >= 100) return "locked";
    if (heat >= 85) return "warning";
    if (heat >= 60) return "warm";
    return "quiet";
  }

  function getEscalatedLockRatingRange(state, config) {
    const bump = config.escalateRating ? (state.locksCompletedToday || 0) * 100 : 0;
    const minRating = Math.min(3500, config.lockMinRating + bump);
    const maxRating = Math.min(3500, Math.max(minRating, config.lockMaxRating + bump));
    return { minRating, maxRating };
  }

  function estimateSecondsToLock(heat, config, multiplier = 1.0) {
    if (heat >= 100) return 0;
    const basePerSec = 100 / (config.maxMinutes * 60);
    const rate = basePerSec * Math.max(0.1, multiplier);
    return Math.ceil((100 - heat) / rate);
  }

  /**
   * Computes the live behavioral rate profile from URL classification, content telemetry, and session momentum.
   */
  function computeBehaviorProfile(urlMatch, telemetry, continuousScrollSeconds, config) {
    if (!urlMatch || urlMatch.kind !== "feed") {
      return { behavior: "idle", label: "Idle", multiplier: 0, advancesMomentum: false };
    }

    // Short-form video feeds (Reels / Watch)
    if (urlMatch.feedType === "reel" && config.reelsMultiplier) {
      const switches = Number(telemetry?.reelSwitches60s || 0);
      if (switches >= config.rapidFlickSwitchesPerMin) {
        return {
          behavior: "flicking",
          label: "Rapid flicking",
          multiplier: HEAT_RATES.flicking,
          advancesMomentum: true,
        };
      }
      return {
        behavior: "reels",
        label: "Reels",
        multiplier: HEAT_RATES.reels,
        advancesMomentum: true,
      };
    }

    // Standard feed: if content telemetry is available and user barely scrolled (<150px in 15s),
    // treat as floating chat or slow reading (0.35x, does not advance trance momentum or re-check dwell).
    if (telemetry && Number.isFinite(telemetry.recentScrollPx15s)) {
      if (telemetry.isChatTyping && telemetry.recentScrollPx15s < config.readingScrollThresholdPx) {
        return {
          behavior: "chatting",
          label: "Chatting",
          multiplier: HEAT_RATES.reading,
          advancesMomentum: false,
        };
      }
      if (telemetry.recentScrollPx15s < config.readingScrollThresholdPx) {
        return {
          behavior: "reading",
          label: "Reading / still",
          multiplier: HEAT_RATES.reading,
          advancesMomentum: false,
        };
      }
    }

    // Active feed scrolling -> session momentum curve (quick rest -> scrolling -> trance)
    const scrollSec = Number(continuousScrollSeconds || 0);
    if (scrollSec < config.quickRestMaxSeconds) {
      return {
        behavior: "quick_rest",
        label: "Quick rest",
        multiplier: HEAT_RATES.quickRest,
        advancesMomentum: true,
      };
    }
    if (scrollSec >= config.tranceMinSeconds) {
      return {
        behavior: "trance",
        label: "Trance",
        multiplier: HEAT_RATES.trance,
        advancesMomentum: true,
      };
    }
    return {
      behavior: "scrolling",
      label: "Scrolling",
      multiplier: HEAT_RATES.scrolling,
      advancesMomentum: true,
    };
  }

  function getRecheckSpikeForVisitCount(visitCount, config) {
    if (!config.recheckPenalty || visitCount <= config.recheckFreeVisits) {
      return 0;
    }
    const schedule = Array.isArray(config.recheckSpikeSchedule) && config.recheckSpikeSchedule.length
      ? config.recheckSpikeSchedule
      : DEFAULT_CONFIG.recheckSpikeSchedule;
    const idx = Math.min(schedule.length - 1, visitCount - config.recheckFreeVisits - 1);
    return schedule[idx];
  }

  /**
   * Pure 1-tick transition of the Forcecode v2 state machine.
   */
  function tickState(prevState, sample, rawConfig = {}) {
    const config = normalizeConfig(rawConfig);
    const nowMs = Number.isFinite(sample.nowMs) ? sample.nowMs : Date.now();
    const deltaSec = Number.isFinite(sample.deltaSec) && sample.deltaSec > 0 ? sample.deltaSec : 1;
    const nowDate = new Date(nowMs);
    const todayKey = getLocalDateKey(nowDate);
    const events = [];

    let state = {
      ...createInitialState(nowDate),
      ...prevState,
      recentVisitTimestamps: Array.isArray(prevState.recentVisitTimestamps)
        ? [...prevState.recentVisitTimestamps]
        : [],
      lock: { ...(prevState.lock || createInitialState(nowDate).lock) },
      daily: prevState.daily || createInitialDailyState(nowDate),
    };

    // Local midnight rollover
    const dailyRoll = ensureDailyRollover(state.daily, nowDate);
    state.daily = dailyRoll.daily;
    if (dailyRoll.rolledOver || state.dateKey !== todayKey) {
      state.dateKey = todayKey;
      state.heat = 0;
      state.continuousScrollSeconds = 0;
      state.inactiveSeconds = 0;
      state.wasOnFeed = false;
      state.pendingVisitActiveSec = 0;
      state.pendingVisitScrollPx = 0;
      state.pendingVisitCommitted = false;
      state.recentVisitTimestamps = [];
      state.locksCompletedToday = 0;
      state.emergencyPausesToday = 0;
      events.push("daily_rollover");
    }

    // Emergency Pause expiration -> resume Hard Focus Mode with the same problem
    if (
      state.lock.active &&
      state.lock.emergencyPauseUntilMs > 0 &&
      nowMs >= state.lock.emergencyPauseUntilMs
    ) {
      state.lock.emergencyPauseUntilMs = 0;
      events.push("emergency_pause_expired");
    }

    const mode = getEffectiveMode(state, config, nowMs);
    if (mode !== "active") {
      state.wasOnFeed = false;
      state.lastBehavior = { behavior: "idle", label: "Idle", multiplier: 0 };
      return {
        state,
        mode,
        events,
        isActivelyDoomscrolling: false,
        behaviorProfile: state.lastBehavior,
      };
    }

    // Prune compulsive-check visits outside the rolling 30m window
    state.recentVisitTimestamps = state.recentVisitTimestamps.filter(
      (ts) => nowMs - ts <= config.recheckWindowMs
    );

    const urlMatch = classifyUrl(sample.url, config);
    const idleThresholdMs = config.idleSeconds * 1000;
    const isActivelyDoomscrolling = Boolean(
      sample.windowFocused &&
        !sample.windowHidden &&
        Number(sample.idleTimeMs || 0) < idleThresholdMs &&
        urlMatch.kind === "feed"
    );

    const baseRatePerSec = 100 / (config.maxMinutes * 60);

    if (isActivelyDoomscrolling) {
      const telemetry = sample.telemetry || null;
      // Cap active tick duration so waking from laptop sleep never causes a giant heat spike
      const activeDeltaSec = Math.min(deltaSec, 5);

      // Entering a social feed after being away >= recheckAwayThresholdMs starts a pending dwell-gated visit
      if (!state.wasOnFeed) {
        const awayDuration =
          state.lastLeftFeedAtMs > 0 ? nowMs - state.lastLeftFeedAtMs : Infinity;
        if (awayDuration >= config.recheckAwayThresholdMs) {
          state.pendingVisitActiveSec = 0;
          state.pendingVisitScrollPx = 0;
          state.pendingVisitCommitted = false;
        }
        state.wasOnFeed = true;
      }

      // Compute live behavioral multiplier (chatting/reading 0.35x, quick rest 0.7x, scrolling 1.0x, trance 1.35x, reels 2.2x-3.0x)
      const profile = computeBehaviorProfile(
        urlMatch,
        telemetry,
        state.continuousScrollSeconds,
        config
      );
      state.lastBehavior = {
        behavior: profile.behavior,
        label: profile.label,
        multiplier: profile.multiplier,
      };

      // Only count re-check dwell when actually scrolling the feed or watching Reels (never when chatting/reading still at 0.35x)
      if (!state.pendingVisitCommitted && profile.advancesMomentum) {
        state.pendingVisitActiveSec += activeDeltaSec;
        state.pendingVisitScrollPx += Math.max(0, Number(telemetry?.scrollDeltaPx || 0));

        if (
          state.pendingVisitActiveSec >= config.recheckCommitSeconds ||
          state.pendingVisitScrollPx >= config.recheckCommitScrollPx
        ) {
          state.pendingVisitCommitted = true;
          state.recentVisitTimestamps.push(nowMs);
          events.push("visit_committed");

          const spike = getRecheckSpikeForVisitCount(state.recentVisitTimestamps.length, config);
          if (spike > 0) {
            state.heat = Math.min(100, state.heat + spike);
            events.push("recheck_spike");
          }
        }
      }

      if (profile.advancesMomentum) {
        state.continuousScrollSeconds += activeDeltaSec;
      }

      state.inactiveSeconds = 0;
      const gain = baseRatePerSec * profile.multiplier * activeDeltaSec;
      state.heat = Math.min(100, state.heat + gain);

      if (state.heat >= 100) {
        state.heat = 100;
        state.wasOnFeed = false;
        state.continuousScrollSeconds = 0;
        state.lock = {
          active: true,
          problem: null,
          assignedAtSec: Math.floor(nowMs / 1000),
          rerollsUsed: 0,
          excludedKeys: [],
          emergencyPauseUntilMs: 0,
        };
        events.push("lock_triggered");
      }

      return {
        state,
        mode: getEffectiveMode(state, config, nowMs),
        events,
        isActivelyDoomscrolling: true,
        behaviorProfile: state.lastBehavior,
      };
    }

    // Inactive (abandoned idle tab >= 30s, unfocused Zen, DM, or non-social tab) -> 0 heat gain
    if (state.wasOnFeed) {
      state.wasOnFeed = false;
      state.lastLeftFeedAtMs = nowMs;
    }

    state.inactiveSeconds += deltaSec;
    state.lastBehavior = { behavior: "idle", label: "Idle", multiplier: 0 };

    if (state.inactiveSeconds >= config.cooldownDelaySeconds) {
      // Genuine break resets session trance momentum and cools heat down
      // Only apply cooldown to elapsed seconds past cooldownDelaySeconds (accurate across large sleep deltaSec)
      const cooldownSec = Math.min(
        deltaSec,
        state.inactiveSeconds - config.cooldownDelaySeconds
      );
      state.continuousScrollSeconds = 0;
      if (state.heat > 0 && cooldownSec > 0) {
        const drain = baseRatePerSec * config.cooldownRateFactor * cooldownSec;
        state.heat = Math.max(0, state.heat - drain);
      }
    }

    return {
      state,
      mode: getEffectiveMode(state, config, nowMs),
      events,
      isActivelyDoomscrolling: false,
      behaviorProfile: state.lastBehavior,
    };
  }

  function completeLock(state) {
    return {
      ...state,
      heat: 0,
      inactiveSeconds: 0,
      continuousScrollSeconds: 0,
      wasOnFeed: false,
      pendingVisitActiveSec: 0,
      pendingVisitScrollPx: 0,
      pendingVisitCommitted: false,
      lastBehavior: { behavior: "idle", label: "Idle", multiplier: 0 },
      locksCompletedToday: (state.locksCompletedToday || 0) + 1,
      lock: {
        active: false,
        problem: null,
        assignedAtSec: 0,
        rerollsUsed: 0,
        excludedKeys: [],
        emergencyPauseUntilMs: 0,
      },
    };
  }

  function applyLockReroll(state, newProblem, nowSec) {
    return {
      ...state,
      lock: applyReroll(state.lock, newProblem, nowSec),
    };
  }

  function startEmergencyPause(
    state,
    typedPhrase,
    waitedSeconds,
    nowMs = Date.now(),
    minWaitSeconds = EMERGENCY_WAIT_SECONDS
  ) {
    if (!state.lock?.active) {
      return { ok: false, reason: "Not currently locked." };
    }
    if (Number(waitedSeconds) < minWaitSeconds) {
      return {
        ok: false,
        reason: `Wait ${minWaitSeconds - Math.floor(waitedSeconds)}s more before pausing.`,
      };
    }
    if (String(typedPhrase || "").trim() !== EMERGENCY_PHRASE) {
      return {
        ok: false,
        reason: "Confirmation phrase does not match exactly.",
      };
    }

    return {
      ok: true,
      state: {
        ...state,
        emergencyPausesToday: (state.emergencyPausesToday || 0) + 1,
        lock: {
          ...state.lock,
          emergencyPauseUntilMs: nowMs + EMERGENCY_PAUSE_MS,
        },
      },
    };
  }

  // --- src/chrome/runtime.mjs ---
  /**
   * Zen Browser / Firefox Sine privileged chrome runtime for Forcecode.
   * Bundled with src/core/* into forcecode.uc.mjs via scripts/build.mjs.
   */

  const XHTML_NS = "http://www.w3.org/1999/xhtml";
  const OBS_TOPIC = "forcecode:state-changed";
  const PREF_BRANCH = "forcecode.";
  const TELEMETRY_FRAME_SCRIPT =
    typeof __FORCECODE_TELEMETRY_FRAME_URI__ === "string"
      ? __FORCECODE_TELEMETRY_FRAME_URI__
      : "chrome://sine/content/forcecode/telemetry-frame.js";
  const TELEMETRY_MESSAGE = "Forcecode:Telemetry";
  const TELEMETRY_STALE_MS = 5000;
  const CF_CAPTURE_FRAME_SCRIPT =
    typeof __FORCECODE_CF_CAPTURE_FRAME_URI__ === "string"
      ? __FORCECODE_CF_CAPTURE_FRAME_URI__
      : "chrome://sine/content/forcecode/cf-capture-frame.js";
  const CF_PROBLEM_HTML_MESSAGE = "Forcecode:ProblemHtml";
  const CF_CAPTURE_DEBUG_MESSAGE = "Forcecode:CaptureDebug";
  const CF_STOP_CAPTURE_MESSAGE = "Forcecode:StopCapture";

  function initForcecodeWindow() {
    if (typeof window === "undefined" || typeof document === "undefined") return;
    if (window.__FORCECODE_INITIALIZED__) return;
    window.__FORCECODE_INITIALIZED__ = true;

    const winId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const statePath = PathUtils.join(PathUtils.profileDir, "forcecode-state.json");
    const cachePath = PathUtils.join(PathUtils.profileDir, "forcecode-cf-cache.json");

    let idleService = null;
    try {
      const _Cc = globalThis.Cc ?? Components.classes;
      const _Ci = globalThis.Ci ?? Components.interfaces;
      idleService = _Cc["@mozilla.org/widget/useridleservice;1"].getService(_Ci.nsIUserIdleService);
    } catch {
      idleService = null;
    }

    let config = readPreferences();
    let state = createInitialState(new Date());
    let cfCache = null;
    let lastTelemetry = null;
    const injectedFrameLoaders = new WeakSet();
    const injectedCfFrameLoaders = new WeakSet();
    const browserTelemetry = new WeakMap();
    let stateLoaded = false;
    let isTicking = false;
    let lastTickAtMs = 0;
    let isAssigningProblem = false;
    let cfAssignBackoffMs = 0;
    let cfAssignNextRetryAtMs = 0;
    let isVerifying = false;
    let isLaunchingVscode = false;
    let vscodeLaunchController = null;
    let vscodeAbortReason = null;
    let lastVerifyAtMs = 0;
    let lastDiskSaveAtMs = 0;
    let lastSavedHeat = 0;
    let modalOpen = false;
    let lastOverlaySignature = "";
    let statusFeedback = { text: "", tone: "" };
    const statementCache = new Map();

    // Emergency Pause local UI state (per-window)
    let emergencyOpen = false;
    let emergencyStartedAtMs = 0;
    let emergencyTypedPhrase = "";

    // Debug testing state (active only in debug build or when forcecode.debug.enabled = true)
    let debugMockIdleMs = null;
    let debugDockCollapsed = false; // Open by default in debug mode
    const debugLogs = [];
    const MAX_DEBUG_LOGS = 80;
    let lastLoggedTickSignature = "";

    // DOM references
    let toolbarBtn = null;
    let toolbarLabel = null;
    let viewportLayer = null;
    let heatEdge = null;
    let heatEdgeFill = null;
    let toastEl = null;
    let toastText = null;
    let toastActionBtn = null;
    let overlayEl = null;
    let overlayChromeEl = null;
    let overlayBrowserWrapEl = null;
    let embeddedBrowserEl = null;
    let embeddedBrowserProblemKey = "";
    let popoverBackdropEl = null;
    let popoverEl = null;
    let debugDockEl = null;
    let debugTelemetryEl = null;
    let debugLogEl = null;
    let debugIdleToggleBtn = null;
    let debugHandleBtn = null;
    let debugCollapseBtn = null;

    function isDebugActive() {
      return Boolean(
        (typeof __FORCECODE_DEBUG_BUILD__ !== "undefined" && __FORCECODE_DEBUG_BUILD__) ||
          config.debugEnabled
      );
    }

    function getEmergencyWaitSeconds() {
      return isDebugActive() ? 3 : EMERGENCY_WAIT_SECONDS;
    }

    function appendDebugLogNode(entry) {
      if (!debugLogEl) return;
      const line = el("div", "fc-debug-log-line", `[${entry.time}] ${entry.text}`);
      if (entry.level) line.dataset.level = entry.level;
      debugLogEl.appendChild(line);
      while (debugLogEl.childElementCount > MAX_DEBUG_LOGS) {
        debugLogEl.removeChild(debugLogEl.firstChild);
      }
      debugLogEl.scrollTop = debugLogEl.scrollHeight;
    }

    function debugLog(message, data, level = "") {
      if (!isDebugActive()) return;
      const now = new Date();
      const time = [now.getHours(), now.getMinutes(), now.getSeconds()]
        .map((n) => String(n).padStart(2, "0"))
        .join(":");
      let suffix = "";
      if (data !== undefined) {
        try {
          suffix = " " + JSON.stringify(data);
        } catch {
          suffix = " " + String(data);
        }
      }
      const text = `${message}${suffix}`;
      const entry = { time, text, level };
      debugLogs.push(entry);
      if (debugLogs.length > MAX_DEBUG_LOGS) {
        debugLogs.shift();
      }
      appendDebugLogNode(entry);
      if (level === "error") {
        console.error("[Forcecode DEBUG]", message, data ?? "");
      } else {
        console.log("[Forcecode DEBUG]", message, data ?? "");
      }
    }

    function el(tag, className, textContent) {
      const node = document.createElementNS(XHTML_NS, tag);
      if (className) node.className = className;
      if (textContent !== undefined) node.textContent = textContent;
      return node;
    }

    function getPrefStr(name, fallback) {
      try {
        return Services.prefs.getStringPref(name, fallback);
      } catch {
        return fallback;
      }
    }

    function getPrefBool(name, fallback) {
      try {
        return Services.prefs.getBoolPref(name, fallback);
      } catch {
        return fallback;
      }
    }

    function readPreferences() {
      return normalizeConfig({
        handle: getPrefStr("forcecode.cf.handle", ""),
        dailyEnabled: getPrefBool("forcecode.daily.enabled", true),
        dailyMinRating: getPrefStr("forcecode.daily.minRating", "1800"),
        dailyMaxRating: getPrefStr("forcecode.daily.maxRating", "2200"),
        lockMinRating: getPrefStr("forcecode.lock.minRating", "1600"),
        lockMaxRating: getPrefStr("forcecode.lock.maxRating", "2000"),
        maxMinutes: getPrefStr("forcecode.heat.maxMinutes", "10"),
        idleSeconds: getPrefStr("forcecode.heat.idleSeconds", "30"),
        exemptDMs: getPrefBool("forcecode.heat.exemptDMs", true),
        reelsMultiplier: getPrefBool("forcecode.heat.reelsMultiplier", true),
        recheckPenalty: getPrefBool("forcecode.heat.recheckPenalty", true),
        escalateRating: getPrefBool("forcecode.lock.escalateRating", true),
        allowlist: parseAllowlist(getPrefStr("forcecode.lock.allowlist", "")),
        guardSettings: getPrefBool("forcecode.lock.guardSettings", false),
        debugEnabled: getPrefBool("forcecode.debug.enabled", false),
        vscodeFolder: getPrefStr("forcecode.vscode.folder", "").trim(),
        vscodeUseCph: getPrefBool("forcecode.vscode.useCph", true),
        vscodeCphPort: getPrefStr("forcecode.vscode.cphPort", String(CPH_DEFAULT_PORT)).trim(),
        vscodeTemplatePath: getPrefStr("forcecode.vscode.templatePath", "").trim(),
      });
    }

    function getCurrentTabUrl() {
      try {
        return gBrowser?.selectedBrowser?.currentURI?.spec || "";
      } catch {
        return "";
      }
    }

    function getIdleTimeMs() {
      if (isDebugActive() && Number.isFinite(debugMockIdleMs)) {
        return debugMockIdleMs;
      }
      try {
        return idleService ? Number(idleService.idleTime || 0) : 0;
      } catch {
        return 0;
      }
    }

    function formatDuration(totalSec) {
      const s = Math.max(0, Math.ceil(totalSec));
      const m = Math.floor(s / 60);
      const rem = s % 60;
      return m > 0 ? `${m}m ${String(rem).padStart(2, "0")}s` : `${rem}s`;
    }

    async function loadStateFromDisk() {
      try {
        if (await IOUtils.exists(statePath)) {
          const parsed = await IOUtils.readJSON(statePath);
          if (parsed && typeof parsed === "object") {
            const base = createInitialState(new Date());
            state = {
              ...base,
              ...parsed,
              daily: { ...base.daily, ...(parsed.daily || {}) },
              lock: { ...base.lock, ...(parsed.lock || {}) },
            };
          }
        }
      } catch (err) {
        console.error("[Forcecode] Failed reading state:", err);
      }
      stateLoaded = true;
      lastSavedHeat = state.heat;
    }

    async function saveStateToDisk(broadcast = true) {
      try {
        await IOUtils.writeJSON(statePath, state, { tmpPath: `${statePath}.${winId}.tmp` });
        lastDiskSaveAtMs = Date.now();
        lastSavedHeat = state.heat;
        if (broadcast) {
          Services.obs.notifyObservers(null, OBS_TOPIC, winId);
        }
      } catch (err) {
        console.error("[Forcecode] Failed writing state:", err);
      }
    }

    async function persistCfCacheToDisk() {
      if (!cfCache) return;
      try {
        await IOUtils.writeJSON(cachePath, cfCache, { tmpPath: `${cachePath}.${winId}.tmp` });
      } catch (err) {
        console.warn("[Forcecode] Cache write failed:", err);
      }
    }

    function isPrimaryWindow() {
      const isFocusedWindow = Services.focus.activeWindow === window;
      const isMostRecent = Services.wm.getMostRecentWindow("navigator:browser") === window;
      return isFocusedWindow || (!Services.focus.activeWindow && isMostRecent);
    }

    function resetCfAssignBackoff() {
      cfAssignBackoffMs = 0;
      cfAssignNextRetryAtMs = 0;
    }

    async function loadOrFetchCfCache(forceRefresh = false) {
      const nowMs = Date.now();
      if (!forceRefresh && cfCache && cfCache.handle === config.handle && nowMs - cfCache.fetchedAtMs < CF_CACHE_TTL_MS) {
        return cfCache;
      }

      if (!forceRefresh) {
        try {
          if (await IOUtils.exists(cachePath)) {
            const disk = await IOUtils.readJSON(cachePath);
            if (
              disk &&
              Array.isArray(disk.problems) &&
              disk.handle === config.handle &&
              nowMs - Number(disk.fetchedAtMs || 0) < CF_CACHE_TTL_MS
            ) {
              cfCache = disk;
              return cfCache;
            }
          }
        } catch (err) {
          console.warn("[Forcecode] Cache read failed, refetching:", err);
        }
      }

      const [problems, solvedSet] = await Promise.all([
        fetchProblemset(fetch),
        fetchSolvedSet(config.handle, fetch),
      ]);

      cfCache = {
        handle: config.handle,
        fetchedAtMs: nowMs,
        problems,
        solvedKeys: Array.from(solvedSet),
      };

      await persistCfCacheToDisk();
      return cfCache;
    }

    async function ensureRequiredProblemsAssigned({ force = false } = {}) {
      if (!config.handle || isAssigningProblem) return;

      const needsDaily = config.dailyEnabled && !state.daily.problem;
      const needsLock = state.lock.active && !state.lock.problem;
      if (!needsDaily && !needsLock) return;

      if (!force && !isPrimaryWindow()) return;
      if (!force && Date.now() < cfAssignNextRetryAtMs) return;

      isAssigningProblem = true;
      debugLog("Assigning required CF problem(s)", { needsDaily, needsLock, handle: config.handle });
      try {
        const cache = await loadOrFetchCfCache(false);
        const solvedSet = new Set(cache.solvedKeys || []);
        const nowSec = Math.floor(Date.now() / 1000);
        let changed = false;

        if (config.dailyEnabled && !state.daily.problem) {
          const picked = pickProblem(cache.problems, solvedSet, {
            minRating: config.dailyMinRating,
            maxRating: config.dailyMaxRating,
            excludeKeys: state.daily.excludedKeys || [],
          });
          if (picked) {
            state = {
              ...state,
              daily: {
                ...state.daily,
                problem: picked,
                assignedAtSec: nowSec,
              },
            };
            changed = true;
            debugLog("Assigned Daily Problem", { key: problemKey(picked), rating: picked.rating }, "event");
          }
        }

        if (state.lock.active && !state.lock.problem) {
          const range = getEscalatedLockRatingRange(state, config);
          const dailyKey = problemKey(state.daily.problem);
          const excludeKeys = [...(state.lock.excludedKeys || [])];
          if (dailyKey && !excludeKeys.includes(dailyKey)) {
            excludeKeys.push(dailyKey);
          }
          const picked = pickProblem(cache.problems, solvedSet, {
            minRating: range.minRating,
            maxRating: range.maxRating,
            excludeKeys,
          });
          if (picked) {
            state = {
              ...state,
              lock: {
                ...state.lock,
                problem: picked,
                assignedAtSec: nowSec,
              },
            };
            changed = true;
            debugLog("Assigned Lock Problem", { key: problemKey(picked), rating: picked.rating }, "event");
          }
        }

        resetCfAssignBackoff();
        if (changed) {
          statusFeedback = { text: "", tone: "" };
          await saveStateToDisk(true);
          renderAll(true);
        }
      } catch (err) {
        cfAssignBackoffMs = cfAssignBackoffMs ? Math.min(60_000, cfAssignBackoffMs * 2) : 5_000;
        cfAssignNextRetryAtMs = Date.now() + cfAssignBackoffMs;
        debugLog(
          "CF problem assignment failed",
          { error: err.message, nextRetrySec: Math.round(cfAssignBackoffMs / 1000) },
          "error"
        );
        statusFeedback = {
          text: `Codeforces fetch failed: ${err.message}. Retrying in ${Math.round(
            cfAssignBackoffMs / 1000
          )}s (or click Retry).`,
          tone: "error",
        };
        renderAll(false);
      } finally {
        isAssigningProblem = false;
      }
    }

    function openUrlInTab(url, { reusePrefix = false } = {}) {
      if (!url) return;
      try {
        if (reusePrefix && gBrowser?.tabs) {
          for (const tab of gBrowser.tabs) {
            const spec = tab.linkedBrowser?.currentURI?.spec || "";
            if (spec.startsWith(url)) {
              gBrowser.selectedTab = tab;
              return;
            }
          }
        }
        if (typeof gBrowser.addTrustedTab === "function") {
          gBrowser.selectedTab = gBrowser.addTrustedTab(url);
        } else {
          gBrowser.selectedTab = gBrowser.addTab(url, {
            triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
          });
        }
      } catch (err) {
        debugLog("Could not open tab", { url, error: err.message }, "error");
      }
    }

    function openProblemTab(problem) {
      openUrlInTab(problemUrl(problem), { reusePrefix: true });
    }

    function buildSubmitUrl(problem) {
      if (!problem || problem.contestId == null || !problem.index) return "";
      return `https://codeforces.com/contest/${problem.contestId}/submit?problemIndex=${encodeURIComponent(
        String(problem.index).trim().toUpperCase()
      )}`;
    }

    function openSubmitTab(problem) {
      const submitUrl = buildSubmitUrl(problem);
      if (!submitUrl) return;
      openUrlInTab(submitUrl, { reusePrefix: false });
    }

    function launchExternalUri(uriStr) {
      if (!uriStr) return false;
      const _Cc = globalThis.Cc ?? Components.classes;
      const _Ci = globalThis.Ci ?? Components.interfaces;
      const uri = Services.io.newURI(uriStr);
      const bc =
        gBrowser?.selectedBrowser?.browsingContext ||
        embeddedBrowserEl?.browsingContext ||
        window.browsingContext ||
        null;

      debugLog("Launching external URI", { uri: uriStr, hasBrowsingContext: Boolean(bc) });

      const extProto = _Cc["@mozilla.org/uriloader/external-protocol-service;1"].getService(
        _Ci.nsIExternalProtocolService
      );

      try {
        extProto.loadURI(uri, bc);
        debugLog("Launched external URI via nsIExternalProtocolService.loadURI", { uri: uriStr });
        return true;
      } catch (loadErr) {
        debugLog("nsIExternalProtocolService.loadURI failed, trying handler fallback", {
          uri: uriStr,
          error: loadErr?.message || String(loadErr),
        });
      }

      // Fallback: resolve protocol handler via nsIHandlerService / getProtocolHandlerInfo
      const handlerInfo = extProto.getProtocolHandlerInfo(uri.scheme);
      try {
        const handlerSvc = _Cc["@mozilla.org/uriloader/handler-service;1"].getService(
          _Ci.nsIHandlerService
        );
        handlerSvc.fillHandlerInfo(handlerInfo, "");
      } catch {}

      if (
        handlerInfo.preferredAction !== _Ci.nsIHandlerInfo.useSystemDefault &&
        handlerInfo.preferredAction !== _Ci.nsIHandlerInfo.useHelperApp
      ) {
        handlerInfo.preferredAction = _Ci.nsIHandlerInfo.useSystemDefault;
      }
      handlerInfo.launchWithURI(uri, bc);
      debugLog("Launched external URI via protocolHandlerInfo.launchWithURI", {
        uri: uriStr,
        scheme: uri.scheme,
      });
      return true;
    }

    function destroyEmbeddedBrowser() {
      if (!embeddedBrowserEl) {
        embeddedBrowserProblemKey = "";
        return;
      }
      try {
        embeddedBrowserEl.messageManager?.sendAsyncMessage(CF_STOP_CAPTURE_MESSAGE, {});
      } catch {}
      try {
        embeddedBrowserEl.remove();
      } catch {}
      embeddedBrowserEl = null;
      embeddedBrowserProblemKey = "";
    }

    function loadUrlIntoEmbeddedBrowser(browser, url) {
      if (!browser || !url) return;
      try {
        const uri = Services.io.newURI(url);
        try {
          browser.loadURI(uri, {
            triggeringPrincipal: Services.scriptSecurityManager.getContentPrincipal(uri, {}),
          });
          return;
        } catch {
          browser.loadURI(uri, {
            triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
          });
          return;
        }
      } catch (err) {
        debugLog("Embedded browser loadURI fallback", { url, error: err?.message });
        try {
          browser.setAttribute("src", url);
        } catch {}
      }
    }

    function attachCfCaptureScript(browser) {
      if (!browser || !browser.messageManager) return;
      try {
        browser.messageManager.loadFrameScript(CF_CAPTURE_FRAME_SCRIPT, false);
        debugLog("Loaded cf-capture-frame.js into embedded browser");
      } catch (err) {
        debugLog("Failed loading cf-capture-frame.js", { error: err?.message }, "error");
      }
    }

    function ensureEmbeddedBrowser(problem, { forceReload = false } = {}) {
      if (!problem || !overlayBrowserWrapEl) {
        destroyEmbeddedBrowser();
        return;
      }

      const key = problemKey(problem);
      const url = problemUrl(problem);
      if (!key || !url) {
        destroyEmbeddedBrowser();
        return;
      }

      if (!embeddedBrowserEl) {
        const browser = document.createXULElement("browser");
        browser.setAttribute("type", "content");
        browser.setAttribute("remote", "true");
        browser.setAttribute("maychangeremoteness", "true");
        browser.setAttribute("disableglobalhistory", "true");
        browser.setAttribute("transparent", "true");
        browser.setAttribute("flex", "1");
        browser.className = "fc-embedded-browser";
        // Re-attach cf-capture-frame.js whenever Gecko recreates the frameLoader across a
        // Fission remoteness switch (e.g. initial about:blank -> webIsolated=https://codeforces.com).
        browser.addEventListener("XULFrameLoaderCreated", () => {
          if (browser === embeddedBrowserEl) {
            attachCfCaptureScript(browser);
          }
        });
        overlayBrowserWrapEl.appendChild(browser);
        embeddedBrowserEl = browser;
        embeddedBrowserProblemKey = key;
        attachCfCaptureScript(browser);
        loadUrlIntoEmbeddedBrowser(browser, url);
        debugLog("Mounted embedded CF browser", { key, url }, "event");
        return;
      }

      if (embeddedBrowserEl.parentNode !== overlayBrowserWrapEl) {
        overlayBrowserWrapEl.appendChild(embeddedBrowserEl);
      }

      if (embeddedBrowserProblemKey !== key || forceReload) {
        embeddedBrowserProblemKey = key;
        loadUrlIntoEmbeddedBrowser(embeddedBrowserEl, url);
        debugLog(forceReload ? "Reloaded embedded CF browser" : "Navigated embedded CF browser", {
          key,
          url,
        });
      }
    }

    function findProblemForCapturedUrl(capturedUrl) {
      const candidates = [state.lock?.problem, state.daily?.problem].filter(Boolean);
      const normUrl = String(capturedUrl || "").toLowerCase();
      for (const p of candidates) {
        const cid = p.contestId != null ? String(p.contestId) : "";
        const idx = p.index ? String(p.index).trim().toLowerCase() : "";
        if (
          cid &&
          idx &&
          (normUrl.includes(`/problemset/problem/${cid}/${idx}`) ||
            normUrl.includes(`/contest/${cid}/problem/${idx}`) ||
            normUrl.includes(`/gym/${cid}/problem/${idx}`))
        ) {
          return p;
        }
      }
      return state.lock?.active ? state.lock.problem : state.daily?.problem || null;
    }

    const cfCaptureListener = {
      receiveMessage(message) {
        if (message?.name === CF_CAPTURE_DEBUG_MESSAGE) {
          debugLog("CF embed frame", message.data || {});
          return;
        }
        if (message?.name !== CF_PROBLEM_HTML_MESSAGE) return;
        const html = String(message.data?.html || "");
        const capturedUrl = String(message.data?.url || "");
        if (!html) return;

        const problem = findProblemForCapturedUrl(capturedUrl);
        if (!problem) return;

        const key = problemKey(problem);
        if (!key) return;

        try {
          const statement = parseProblemStatement(html, { ...problem, url: capturedUrl || problemUrl(problem) });
          if (statement) {
            statementCache.set(key, { status: "ready", statement });
            debugLog("Captured CF statement from embedded browser", {
              key,
              samples: statement.samples.length,
              styled: Boolean(message.data?.styled),
            });
          }
        } catch (err) {
          debugLog("Failed parsing captured CF statement", { key, error: err?.message }, "error");
        }
      },
    };

    function abortVscodeLaunch(reason = "cancel") {
      if (!vscodeLaunchController) return;
      vscodeAbortReason = reason;
      try {
        vscodeLaunchController.abort();
      } catch {}
    }

    function setStatusAndPatch(text, tone = "") {
      statusFeedback = { text, tone };
      renderAll(false);
      if (modalOpen) {
        renderModal();
      }
    }

    async function handleOpenInVscode(problem) {
      if (!problem || isLaunchingVscode) return;

      if (!config.vscodeFolder) {
        setStatusAndPatch(
          "Set your VS Code folder in Sine → Forcecode preferences (VS Code & CPH Integration).",
          "error"
        );
        return;
      }

      const folderUri = buildVscodeFileUri(config.vscodeFolder);
      if (!folderUri) {
        setStatusAndPatch(
          "Invalid VS Code folder path. Use a local Windows path (e.g. D:\\Coding\\codeforces).",
          "error"
        );
        return;
      }

      isLaunchingVscode = true;
      vscodeLaunchController = new AbortController();
      vscodeAbortReason = null;
      setStatusAndPatch("Opening VS Code…", "");

      try {
        launchExternalUri(folderUri);

        const key = problemKey(problem);
        const stmtEntry = key ? statementCache.get(key) : null;
        const parsedStatement = stmtEntry?.status === "ready" ? stmtEntry.statement : null;
        const payload = buildCphPayload(parsedStatement, problem);

        if (config.vscodeUseCph) {
          setStatusAndPatch("Waiting for VS Code + CPH… (0s)", "");
          const cphRes = await postToCphWithRetry(payload, {
            port: config.vscodeCphPort,
            fetchFn: fetch,
            signal: vscodeLaunchController.signal,
            onProgress: ({ elapsedMs }) => {
              if (vscodeLaunchController?.signal.aborted) return;
              const sec = Math.max(1, Math.round(elapsedMs / 1000));
              setStatusAndPatch(`Waiting for VS Code + CPH… (${sec}s)`, "");
            },
          });
          if (cphRes.ok) {
            debugLog("Sent problem to CPH", { key, attempts: cphRes.attempts }, "event");
            setStatusAndPatch("Sent to CPH!", "success");
            return;
          }
          if (cphRes.aborted && vscodeAbortReason === "cancel") {
            debugLog("VS Code/CPH wait cancelled", { key, attempts: cphRes.attempts });
            return;
          }
          if (cphRes.aborted && vscodeAbortReason === "fallback") {
            debugLog("User triggered immediate .cpp fallback", { key, attempts: cphRes.attempts });
            setStatusAndPatch("Creating local .cpp file…", "");
          } else {
            debugLog("CPH unreachable, falling back to local .cpp", {
              key,
              error: cphRes.error,
              attempts: cphRes.attempts,
            });
            setStatusAndPatch("CPH did not respond — creating local .cpp file…", "");
          }
        }

        const filename = sanitizeProblemFilename(problem);
        const filePath = PathUtils.join(config.vscodeFolder, filename);
        if (!(await IOUtils.exists(filePath))) {
          let templateContent = "";
          if (config.vscodeTemplatePath) {
            try {
              if (await IOUtils.exists(config.vscodeTemplatePath)) {
                templateContent = await IOUtils.readUTF8(config.vscodeTemplatePath);
              }
            } catch (tplErr) {
              debugLog("Template read failed, using default C++20 starter", {
                path: config.vscodeTemplatePath,
                error: tplErr.message,
              });
            }
          }
          const cppContent = buildFallbackCppContent(problem, templateContent);
          await IOUtils.writeUTF8(filePath, cppContent, { tmpPath: `${filePath}.${winId}.tmp` });
        }

        const fileUri = buildVscodeFileUri(filePath);
        if (fileUri) {
          launchExternalUri(fileUri);
        }
        debugLog("Opened fallback .cpp in VS Code", { filePath }, "event");
        setStatusAndPatch(`Opened ${filename} in VS Code.`, "success");
      } catch (err) {
        debugLog("Open in VS Code failed", { error: err.message }, "error");
        setStatusAndPatch(`VS Code launch failed: ${err.message}`, "error");
      } finally {
        vscodeLaunchController = null;
        vscodeAbortReason = null;
        isLaunchingVscode = false;
        renderAll(false);
        if (modalOpen) {
          renderModal();
        }
      }
    }

    async function handleVerify(targetKind) {
      if (isVerifying) return;
      const isLock = targetKind === "lock";
      const targetProblem = isLock ? state.lock.problem : state.daily.problem;
      const minTimestampSec = isLock
        ? state.lock.assignedAtSec
        : getStartOfLocalDaySec(new Date());

      isVerifying = true;
      statusFeedback = { text: "Checking Codeforces submissions...", tone: "" };
      renderAll(false);
      if (modalOpen) renderModal();

      let unlocked = false;
      try {
        const result = await verifySubmission(
          config.handle,
          targetProblem,
          minTimestampSec,
          fetch,
          { lastCheckAtMs: lastVerifyAtMs, nowMs: Date.now() }
        );

        if (!result.rateLimited) {
          lastVerifyAtMs = Date.now();
        }

        if (result.ok) {
          unlocked = true;
          abortVscodeLaunch("cancel");
          const solvedKey = problemKey(targetProblem);
          if (cfCache && solvedKey && !cfCache.solvedKeys.includes(solvedKey)) {
            cfCache.solvedKeys.push(solvedKey);
            await persistCfCacheToDisk();
          }

          if (isLock) {
            state = completeLock(state);
            emergencyOpen = false;
            emergencyStartedAtMs = 0;
            emergencyTypedPhrase = "";
            statusFeedback = { text: `${result.message} Hard Focus Mode unlocked!`, tone: "success" };
          } else {
            state = {
              ...state,
              daily: markDailyCompleted(state.daily, new Date()),
            };
            statusFeedback = {
              text: `${result.message} Daily streak: ${state.daily.currentStreak}!`,
              tone: "success",
            };
          }
          await saveStateToDisk(true);
        } else {
          statusFeedback = { text: result.message, tone: result.rateLimited ? "" : "error" };
        }
      } catch (err) {
        statusFeedback = { text: `Verification failed: ${err.message}`, tone: "error" };
      } finally {
        isVerifying = false;
        renderAll(unlocked);
        if (modalOpen) renderModal();
      }
    }

    async function handleReroll(targetKind) {
      const isLock = targetKind === "lock";
      const entry = isLock ? state.lock : state.daily;
      if (!canReroll(entry)) return;

      abortVscodeLaunch("cancel");
      statusFeedback = { text: "Picking a replacement problem...", tone: "" };
      renderAll(true);

      try {
        const cache = await loadOrFetchCfCache(false);
        const solvedSet = new Set(cache.solvedKeys || []);
        const excludeKeys = [...(entry.excludedKeys || [])];
        const currentKey = problemKey(entry.problem);
        if (currentKey && !excludeKeys.includes(currentKey)) {
          excludeKeys.push(currentKey);
        }

        const range = isLock
          ? getEscalatedLockRatingRange(state, config)
          : { minRating: config.dailyMinRating, maxRating: config.dailyMaxRating };

        const replacement = pickProblem(cache.problems, solvedSet, {
          minRating: range.minRating,
          maxRating: range.maxRating,
          excludeKeys,
        });

        if (!replacement) {
          statusFeedback = {
            text: "No alternate unsolved problems found in your rating range.",
            tone: "error",
          };
          renderAll(true);
          return;
        }

        const nowSec = Math.floor(Date.now() / 1000);
        if (isLock) {
          state = applyLockReroll(state, replacement, nowSec);
        } else {
          state = {
            ...state,
            daily: applyReroll(state.daily, replacement, nowSec),
          };
        }
        statusFeedback = { text: `Rerolled to ${problemKey(replacement)}.`, tone: "success" };
        await saveStateToDisk(true);
      } catch (err) {
        statusFeedback = { text: `Reroll failed: ${err.message}`, tone: "error" };
      } finally {
        renderAll(true);
      }
    }

    function mountChromeUI() {
      // Remove any orphaned elements from a previous hot-reload
      document.getElementById("forcecode-toolbar-btn")?.remove();
      document.getElementById("forcecode-viewport-layer")?.remove();
      document.getElementById("forcecode-debug-dock")?.remove();

      // 1. Native-styled Zen toolbar button (dot + quiet label)
      const navTarget =
        document.getElementById("nav-bar-customization-target") ||
        document.getElementById("nav-bar");
      if (navTarget) {
        toolbarBtn = el("button", "toolbarbutton-1");
        toolbarBtn.id = "forcecode-toolbar-btn";
        toolbarBtn.setAttribute("title", "Forcecode");
        toolbarBtn.appendChild(el("span", "fc-tb-dot"));
        toolbarLabel = el("span", "", "Forcecode");
        toolbarBtn.appendChild(toolbarLabel);
        toolbarBtn.addEventListener("click", () => {
          modalOpen = !modalOpen;
          renderModal();
        });
        navTarget.appendChild(toolbarBtn);
      }

      // 2. Viewport-scoped layer inside Zen/Firefox content container (covers only webpage viewport)
      const viewportHost =
        document.getElementById("tabbrowser-tabbox") ||
        document.getElementById("zen-appcontent-wrapper") ||
        document.getElementById("appcontent") ||
        document.getElementById("browser") ||
        document.documentElement;

      if (viewportHost) {
        viewportLayer = el("div");
        viewportLayer.id = "forcecode-viewport-layer";

        // Ambient top heat hairline
        heatEdge = el("div");
        heatEdge.id = "forcecode-heat-edge";
        heatEdgeFill = el("div");
        heatEdgeFill.id = "forcecode-heat-edge-fill";
        heatEdge.appendChild(heatEdgeFill);

        // Quiet Zen-style floating toast (warm / warning / emergency pause)
        toastEl = el("div");
        toastEl.id = "forcecode-toast";
        toastEl.appendChild(el("span", "fc-toast-dot"));
        toastText = el("span", "", "");
        toastActionBtn = el("button", "fc-toast-action", "Details");
        toastActionBtn.addEventListener("click", () => {
          const mode = getEffectiveMode(state, config, Date.now());
          if (mode === "emergency_pause" && state.lock.problem) {
            openProblemTab(state.lock.problem);
          } else {
            modalOpen = true;
            renderModal();
          }
        });
        toastEl.appendChild(toastText);
        toastEl.appendChild(toastActionBtn);

        // Full-canvas Zen Focus Curtain with persistent chrome bar + embedded browser wrapper
        overlayEl = el("div");
        overlayEl.id = "forcecode-overlay";
        overlayChromeEl = el("div", "fc-overlay-chrome");
        overlayBrowserWrapEl = el("div", "fc-overlay-browser-wrap");
        overlayBrowserWrapEl.hidden = true;
        overlayEl.appendChild(overlayChromeEl);
        overlayEl.appendChild(overlayBrowserWrapEl);

        // Zen-native anchored status popover
        popoverBackdropEl = el("div");
        popoverBackdropEl.id = "forcecode-popover-backdrop";
        popoverBackdropEl.addEventListener("click", (ev) => {
          if (ev.target === popoverBackdropEl) {
            modalOpen = false;
            renderModal();
          }
        });
        popoverEl = el("div");
        popoverEl.id = "forcecode-popover";
        popoverBackdropEl.appendChild(popoverEl);

        viewportLayer.appendChild(heatEdge);
        viewportLayer.appendChild(toastEl);
        viewportLayer.appendChild(overlayEl);
        viewportLayer.appendChild(popoverBackdropEl);

        // Persistent open-by-default Zen-native Debug Inspector Dock
        debugDockEl = el("div");
        debugDockEl.id = "forcecode-debug-dock";
        debugDockEl.dataset.collapsed = String(debugDockCollapsed);

        const dockBar = el("div", "fc-debug-dock-bar");
        dockBar.appendChild(
          el(
            "span",
            "",
            typeof __FORCECODE_DEBUG_BUILD__ !== "undefined" && __FORCECODE_DEBUG_BUILD__
              ? "Forcecode · Debug"
              : "Forcecode · Inspector"
          )
        );

        const barBtns = el("div", "fc-debug-actions");
        const openModalBtn = el("button", "fc-btn-debug", "Popover");
        openModalBtn.addEventListener("click", () => {
          modalOpen = !modalOpen;
          renderModal();
        });
        barBtns.appendChild(openModalBtn);

        const clearLogBtn = el("button", "fc-btn-debug", "Clear");
        clearLogBtn.addEventListener("click", () => {
          debugLogs.length = 0;
          if (debugLogEl) debugLogEl.replaceChildren();
        });
        barBtns.appendChild(clearLogBtn);

        debugCollapseBtn = el("button", "fc-btn-debug", debugDockCollapsed ? "+" : "−");
        debugCollapseBtn.addEventListener("click", () => {
          debugDockCollapsed = !debugDockCollapsed;
          debugDockEl.dataset.collapsed = String(debugDockCollapsed);
          debugCollapseBtn.textContent = debugDockCollapsed ? "+" : "−";
        });
        barBtns.appendChild(debugCollapseBtn);
        dockBar.appendChild(barBtns);
        debugDockEl.appendChild(dockBar);

        const dockBody = el("div", "fc-debug-dock-body");
        debugTelemetryEl = el("div", "fc-debug-telemetry", "Initializing...");
        dockBody.appendChild(debugTelemetryEl);

        const actionRow = el("div", "fc-debug-actions");
        const addDockBtn = (label, onClick) => {
          const b = el("button", "fc-btn-debug", label);
          b.addEventListener("click", onClick);
          actionRow.appendChild(b);
          return b;
        };

        debugHandleBtn = addDockBtn("Handle: tourist", () => {
          try {
            Services.prefs.setStringPref("forcecode.cf.handle", "tourist");
          } catch {}
          config = readPreferences();
          debugLog("Set test handle", { handle: config.handle }, "event");
          ensureRequiredProblemsAssigned();
          renderAll(true);
        });
        addDockBtn("+25% Heat", () => debugAddHeat(25));
        addDockBtn("Lock", () => debugTriggerLock());
        addDockBtn("Daily AC", () => debugMockDailyAC());
        addDockBtn("Lock AC", () => debugMockLockAC());
        debugIdleToggleBtn = addDockBtn("Sim Idle", () => {
          debugMockIdleMs = debugMockIdleMs != null ? null : 40_000;
          debugLog("Toggled mock idle", { debugMockIdleMs }, "event");
          renderAll(true);
        });
        addDockBtn("Reset", () => debugResetState());
        dockBody.appendChild(actionRow);

        debugLogEl = el("div", "fc-debug-log");
        for (const existing of debugLogs) {
          appendDebugLogNode(existing);
        }
        dockBody.appendChild(debugLogEl);
        debugDockEl.appendChild(dockBody);

        const dockHost = document.getElementById("browser") || document.documentElement;
        dockHost.appendChild(debugDockEl);

        viewportHost.appendChild(viewportLayer);
      }
    }

    function renderToolbarAndHud(mode, urlMatch, nowMs) {
      if (toolbarBtn && toolbarLabel) {
        if (mode === "setup") {
          toolbarLabel.textContent = "Forcecode";
          toolbarBtn.dataset.state = "daily-pending";
        } else if (mode === "hard_focus_lock") {
          toolbarLabel.textContent = "Locked";
          toolbarBtn.dataset.state = "locked";
        } else if (mode === "emergency_pause") {
          const leftSec = Math.max(0, (state.lock.emergencyPauseUntilMs - nowMs) / 1000);
          toolbarLabel.textContent = `Paused ${Math.ceil(leftSec / 60)}m`;
          toolbarBtn.dataset.state = "paused";
        } else if (mode === "daily_gate") {
          toolbarLabel.textContent =
            state.daily.currentStreak > 0 ? `Daily · ${state.daily.currentStreak}d` : "Daily";
          toolbarBtn.dataset.state = "daily-pending";
        } else {
          const heatPct = Math.round(state.heat);
          toolbarLabel.textContent =
            heatPct >= 20
              ? `${heatPct}%`
              : state.daily.currentStreak > 0
              ? `${state.daily.currentStreak}d`
              : "Forcecode";
          toolbarBtn.dataset.state = heatPct >= 85 ? "locked" : "daily-done";
        }
      }

      if (!heatEdge || !heatEdgeFill || !toastEl) return;

      const zone = getHeatZone(state.heat);
      const showFeedHeat = mode === "active" && urlMatch.kind === "feed" && (zone === "warm" || zone === "warning");
      const beh = state.lastBehavior || { behavior: "idle", label: "Idle", multiplier: 0 };
      const behRateText = beh.multiplier > 0 ? `${beh.label} ${beh.multiplier}×` : beh.label;

      if (showFeedHeat) {
        heatEdge.dataset.visible = "true";
        heatEdge.dataset.tone = zone === "warning" ? "danger" : "warn";
        heatEdgeFill.style.width = `${Math.min(100, Math.max(0, state.heat))}%`;
      } else {
        heatEdge.dataset.visible = "false";
      }

      if (mode === "emergency_pause" && urlMatch.kind !== "feed") {
        const leftSec = Math.max(0, (state.lock.emergencyPauseUntilMs - nowMs) / 1000);
        toastEl.dataset.visible = "true";
        toastEl.dataset.tone = "pause";
        toastText.textContent = `Hard focus resumes in ${formatDuration(leftSec)}`;
        toastActionBtn.textContent = "Open problem";
      } else if (mode === "active" && urlMatch.kind === "feed" && zone === "warning") {
        const effMult = beh.multiplier > 0 ? beh.multiplier : urlMatch.multiplier || 1;
        const secsLeft = estimateSecondsToLock(state.heat, config, effMult);
        toastEl.dataset.visible = "true";
        toastEl.dataset.tone = "danger";
        toastText.textContent = `${Math.round(state.heat)}% · ${behRateText} · ${formatDuration(secsLeft)} left`;
        toastActionBtn.textContent = "Status";
      } else if (mode === "active" && urlMatch.kind === "feed" && zone === "warm") {
        toastEl.dataset.visible = "true";
        toastEl.dataset.tone = "warn";
        toastText.textContent = `${Math.round(state.heat)}% · ${behRateText}`;
        toastActionBtn.textContent = "Status";
      } else {
        toastEl.dataset.visible = "false";
      }
    }

    function updateEmergencyCountdownInPlace(nowMs) {
      if (!emergencyOpen || !overlayEl) return;
      const waitNode = overlayEl.querySelector("#fc-emergency-wait-label");
      const confirmBtn = overlayEl.querySelector("#fc-emergency-confirm-btn");
      if (!waitNode || !confirmBtn) return;

      const requiredWait = getEmergencyWaitSeconds();
      const waited = Math.floor((nowMs - emergencyStartedAtMs) / 1000);
      const remaining = Math.max(0, requiredWait - waited);
      waitNode.textContent =
        remaining > 0
          ? `Cooldown remaining: ${remaining}s before pause can be confirmed${
              isDebugActive() ? " [DEBUG 3s]" : ""
            }`
          : "Cooldown complete. Type the phrase below to pause for 15 minutes.";
      confirmBtn.disabled =
        remaining > 0 || emergencyTypedPhrase.trim() !== EMERGENCY_PHRASE;
    }

    async function debugAddHeat(amount) {
      if (!isDebugActive()) return;
      const nextHeat = Math.min(100, Math.max(0, state.heat + amount));
      state = { ...state, heat: nextHeat };
      if (nextHeat >= 100 && !state.lock.active) {
        state = {
          ...state,
          heat: 100,
          lock: {
            active: true,
            problem: null,
            assignedAtSec: Math.floor(Date.now() / 1000),
            rerollsUsed: 0,
            excludedKeys: [],
            emergencyPauseUntilMs: 0,
          },
        };
      }
      debugLog("debugAddHeat", { amount, heat: state.heat, lockActive: state.lock.active });
      await saveStateToDisk(true);
      await ensureRequiredProblemsAssigned();
      renderAll(true);
    }

    async function debugTriggerLock() {
      if (!isDebugActive()) return;
      state = {
        ...state,
        heat: 100,
        daily: state.daily.completed ? state.daily : markDailyCompleted(state.daily, new Date()),
        lock: {
          active: true,
          problem: state.lock.problem || null,
          assignedAtSec: Math.floor(Date.now() / 1000),
          rerollsUsed: 0,
          excludedKeys: [],
          emergencyPauseUntilMs: 0,
        },
      };
      debugLog("debugTriggerLock");
      await saveStateToDisk(true);
      await ensureRequiredProblemsAssigned();
      renderAll(true);
    }

    async function debugMockDailyAC() {
      if (!isDebugActive()) return;
      state = {
        ...state,
        daily: markDailyCompleted(state.daily, new Date()),
      };
      statusFeedback = {
        text: `[DEBUG] Marked Daily solved (streak ${state.daily.currentStreak}).`,
        tone: "success",
      };
      debugLog("debugMockDailyAC", state.daily);
      await saveStateToDisk(true);
      renderAll(true);
    }

    async function debugMockLockAC() {
      if (!isDebugActive()) return;
      state = completeLock(state);
      emergencyOpen = false;
      emergencyStartedAtMs = 0;
      emergencyTypedPhrase = "";
      statusFeedback = {
        text: `[DEBUG] Unlocked Hard Focus Mode (locksToday=${state.locksCompletedToday}).`,
        tone: "success",
      };
      debugLog("debugMockLockAC", state);
      await saveStateToDisk(true);
      renderAll(true);
    }

    async function debugResetState() {
      if (!isDebugActive()) return;
      state = createInitialState(new Date());
      debugMockIdleMs = null;
      emergencyOpen = false;
      emergencyStartedAtMs = 0;
      emergencyTypedPhrase = "";
      statusFeedback = { text: "[DEBUG] State reset to fresh day.", tone: "" };
      debugLog("debugResetState");
      await saveStateToDisk(true);
      await ensureRequiredProblemsAssigned();
      renderAll(true);
    }

    function updateOverlayControlsInPlace(entry) {
      if (!overlayEl) return;

      const statusNode = overlayEl.querySelector("#fc-overlay-status-line");
      if (statusNode) {
        statusNode.textContent = statusFeedback.text || "";
        if (statusFeedback.tone) {
          statusNode.dataset.tone = statusFeedback.tone;
        } else {
          delete statusNode.dataset.tone;
        }
      }

      const vscodeBtn = overlayEl.querySelector("#fc-overlay-vscode-btn");
      if (vscodeBtn) {
        vscodeBtn.disabled = isLaunchingVscode;
        vscodeBtn.textContent = isLaunchingVscode ? "Opening VS Code…" : "Open in VS Code";
      }

      const cppNowBtn = overlayEl.querySelector("#fc-overlay-cpp-now-btn");
      if (cppNowBtn) {
        cppNowBtn.style.display = isLaunchingVscode && config.vscodeUseCph ? "" : "none";
      }

      const verifyBtn = overlayEl.querySelector("#fc-overlay-verify-btn");
      if (verifyBtn) {
        verifyBtn.disabled = isVerifying;
        verifyBtn.textContent = isVerifying ? "Checking…" : "Check submission";
      }

      const rerollBtn = overlayEl.querySelector("#fc-overlay-reroll-btn");
      if (rerollBtn && entry) {
        rerollBtn.disabled = !canReroll(entry) || isVerifying;
        rerollBtn.textContent = canReroll(entry) ? "Reroll (1)" : "Reroll used";
      }
    }

    function renderOverlay(mode, blocked, forceRebuild = false) {
      if (!overlayEl || !overlayChromeEl || !overlayBrowserWrapEl) return;

      const isLock = mode === "hard_focus_lock" || mode === "emergency_pause";
      const gateActive = mode === "daily_gate" || isLock;
      const targetKind = isLock ? "lock" : "daily";
      const entry = isLock ? state.lock : state.daily;
      const problem = gateActive ? entry?.problem || null : null;

      if (!blocked) {
        overlayEl.dataset.visible = "false";
        lastOverlaySignature = "";
        // Keep the embedded Codeforces <browser> alive while a gate/lock is still active so
        // switching to an unlocked tab and back doesn't reload the page or lose scroll position.
        if (!gateActive || !problem) {
          overlayEl.classList.remove("fc-curtain-embedded");
          overlayBrowserWrapEl.hidden = true;
          destroyEmbeddedBrowser();
        }
        return;
      }

      const pKey = problemKey(problem);
      const signature = [
        mode,
        pKey,
        entry?.rerollsUsed || 0,
        emergencyOpen ? "1" : "0",
        isDebugActive() ? "1" : "0",
        debugMockIdleMs ?? "",
      ].join("|");

      overlayEl.dataset.visible = "true";

      if (problem) {
        overlayEl.classList.add("fc-curtain-embedded");
        overlayBrowserWrapEl.hidden = false;
        ensureEmbeddedBrowser(problem);
      } else {
        overlayEl.classList.remove("fc-curtain-embedded");
        overlayBrowserWrapEl.hidden = true;
        destroyEmbeddedBrowser();
      }

      if (!forceRebuild && signature === lastOverlaySignature) {
        updateEmergencyCountdownInPlace(Date.now());
        updateOverlayControlsInPlace(entry);
        return;
      }
      lastOverlaySignature = signature;

      overlayChromeEl.replaceChildren();

      const range = isLock
        ? getEscalatedLockRatingRange(state, config)
        : { minRating: config.dailyMinRating, maxRating: config.dailyMaxRating };

      const modeLabel =
        mode === "hard_focus_lock"
          ? "Hard focus"
          : mode === "emergency_pause"
          ? "Emergency pause · feeds blocked"
          : "Daily social gate";

      if (problem) {
        // Compact Zen-native top bar above the live embedded Codeforces <browser>
        const bar = el("div", "fc-overlay-bar");

        const left = el("div", "fc-overlay-bar-left");
        const stateGroup = el("div", "fc-curtain-state");
        const dot = el("span", "fc-state-dot");
        dot.dataset.mode = mode;
        stateGroup.appendChild(dot);
        stateGroup.appendChild(el("span", "", modeLabel));
        left.appendChild(stateGroup);

        const metaParts = [`CF ${pKey}`];
        if (problem.rating) metaParts.push(String(problem.rating));
        metaParts.push(
          isLock
            ? `Lock ${state.locksCompletedToday + 1} (${range.minRating}–${range.maxRating})`
            : `Streak ${state.daily.currentStreak}d`
        );
        left.appendChild(el("span", "fc-overlay-bar-meta", metaParts.join(" · ")));
        bar.appendChild(left);

        const actions = el("div", "fc-overlay-bar-actions");

        const vscodeBtn = el(
          "button",
          "fc-btn fc-btn-primary fc-btn-sm",
          isLaunchingVscode ? "Opening VS Code…" : "Open in VS Code"
        );
        vscodeBtn.id = "fc-overlay-vscode-btn";
        vscodeBtn.disabled = isLaunchingVscode;
        vscodeBtn.addEventListener("click", () => handleOpenInVscode(problem));
        actions.appendChild(vscodeBtn);

        const cppNowBtn = el("button", "fc-btn fc-btn-ghost fc-btn-sm", "Open .cpp now");
        cppNowBtn.id = "fc-overlay-cpp-now-btn";
        cppNowBtn.style.display = isLaunchingVscode && config.vscodeUseCph ? "" : "none";
        cppNowBtn.addEventListener("click", () => abortVscodeLaunch("fallback"));
        actions.appendChild(cppNowBtn);

        const submitBtn = el("button", "fc-btn fc-btn-sm", "Submit");
        submitBtn.addEventListener("click", () => {
          const submitUrl = buildSubmitUrl(problem);
          if (!submitUrl) return;
          ensureEmbeddedBrowser(problem);
          if (embeddedBrowserEl) {
            loadUrlIntoEmbeddedBrowser(embeddedBrowserEl, submitUrl);
            debugLog("Navigated embedded CF browser to Submit", {
              key: pKey,
              url: submitUrl,
            });
          }
        });
        actions.appendChild(submitBtn);

        const verifyBtn = el(
          "button",
          "fc-btn fc-btn-sm",
          isVerifying ? "Checking…" : "Check submission"
        );
        verifyBtn.id = "fc-overlay-verify-btn";
        verifyBtn.disabled = isVerifying;
        verifyBtn.addEventListener("click", () => handleVerify(targetKind));
        actions.appendChild(verifyBtn);

        const reloadBtn = el("button", "fc-btn fc-btn-ghost fc-btn-sm", "Reload");
        reloadBtn.addEventListener("click", () => {
          ensureEmbeddedBrowser(problem, { forceReload: true });
        });
        actions.appendChild(reloadBtn);

        const openTabBtn = el("button", "fc-btn fc-btn-ghost fc-btn-sm", "Open in tab");
        openTabBtn.addEventListener("click", () => openProblemTab(problem));
        actions.appendChild(openTabBtn);

        const rerollBtn = el(
          "button",
          "fc-btn fc-btn-ghost fc-btn-sm",
          canReroll(entry) ? "Reroll (1)" : "Reroll used"
        );
        rerollBtn.id = "fc-overlay-reroll-btn";
        rerollBtn.disabled = !canReroll(entry) || isVerifying;
        rerollBtn.addEventListener("click", () => handleReroll(targetKind));
        actions.appendChild(rerollBtn);

        if (mode === "hard_focus_lock") {
          const pauseToggle = el(
            "button",
            "fc-btn fc-btn-ghost fc-btn-sm",
            emergencyOpen ? "Cancel pause" : "Pause 15m"
          );
          pauseToggle.addEventListener("click", () => {
            emergencyOpen = !emergencyOpen;
            emergencyStartedAtMs = emergencyOpen ? Date.now() : 0;
            emergencyTypedPhrase = "";
            renderOverlay(mode, true, true);
          });
          actions.appendChild(pauseToggle);
        }

        bar.appendChild(actions);
        overlayChromeEl.appendChild(bar);

        // Persistent status line patched in-place without touching the <browser>
        const statusLine = el("div", "fc-status-line", statusFeedback.text || "");
        statusLine.id = "fc-overlay-status-line";
        if (statusFeedback.tone) statusLine.dataset.tone = statusFeedback.tone;
        overlayChromeEl.appendChild(statusLine);
      } else {
        // Fallback editorial state while problem is being assigned or CF API failed
        const topRail = el("div", "fc-curtain-top");
        const stateGroup = el("div", "fc-curtain-state");
        const dot = el("span", "fc-state-dot");
        dot.dataset.mode = mode;
        stateGroup.appendChild(dot);
        stateGroup.appendChild(el("span", "", modeLabel));
        topRail.appendChild(stateGroup);
        topRail.appendChild(
          el(
            "span",
            "",
            isLock
              ? `Lock ${state.locksCompletedToday + 1} today · ${range.minRating}–${range.maxRating}`
              : `${state.daily.dateKey} · Streak ${state.daily.currentStreak} (best ${state.daily.bestStreak})`
          )
        );
        overlayChromeEl.appendChild(topRail);

        const main = el("div", "fc-curtain-main");
        const eyebrow = el("div", "fc-eyebrow");
        eyebrow.appendChild(
          el("span", "", isLock ? "Assigning penalty problem…" : "Assigning today's daily problem…")
        );
        main.appendChild(eyebrow);

        main.appendChild(
          el(
            "h1",
            "fc-hero-title",
            isLock ? "Time to solve a problem." : "Start with today's Daily."
          )
        );

        main.appendChild(
          el(
            "p",
            "fc-curtain-desc",
            isLock
              ? "Your doomscroll heat reached 100%. Solve this problem on Codeforces to lift Hard Focus Mode."
              : "Social feeds stay paused until today's Daily Problem is Accepted."
          )
        );

        const actions = el("div", "fc-actions");
        const retryBtn = el("button", "fc-btn fc-btn-primary", "Retry fetch");
        retryBtn.addEventListener("click", () => {
          resetCfAssignBackoff();
          ensureRequiredProblemsAssigned({ force: true });
        });
        actions.appendChild(retryBtn);

        if (mode === "hard_focus_lock") {
          const pauseToggle = el(
            "button",
            "fc-btn fc-btn-ghost",
            emergencyOpen ? "Cancel pause" : "Pause 15m"
          );
          pauseToggle.addEventListener("click", () => {
            emergencyOpen = !emergencyOpen;
            emergencyStartedAtMs = emergencyOpen ? Date.now() : 0;
            emergencyTypedPhrase = "";
            renderOverlay(mode, true, true);
          });
          actions.appendChild(pauseToggle);
        }
        main.appendChild(actions);

        const statusLine = el("div", "fc-status-line", statusFeedback.text || "");
        statusLine.id = "fc-overlay-status-line";
        if (statusFeedback.tone) statusLine.dataset.tone = statusFeedback.tone;
        main.appendChild(statusLine);
        overlayChromeEl.appendChild(main);
      }

      // Hairline-separated Emergency Pause drawer (Hard Focus only, rendered above <browser>)
      if (mode === "hard_focus_lock" && emergencyOpen) {
        const emBox = el("div", "fc-emergency-drawer");
        const waitLabel = el("div", "fc-status-line", "");
        waitLabel.id = "fc-emergency-wait-label";
        emBox.appendChild(waitLabel);

        emBox.appendChild(el("div", "fc-phrase-target", EMERGENCY_PHRASE));

        const input = el("input", "fc-input");
        input.type = "text";
        input.placeholder = "Type the phrase above (paste disabled)…";
        input.value = emergencyTypedPhrase;
        input.addEventListener("paste", (ev) => ev.preventDefault());
        input.addEventListener("input", () => {
          emergencyTypedPhrase = input.value;
          updateEmergencyCountdownInPlace(Date.now());
        });
        emBox.appendChild(input);

        const emActions = el("div", "fc-actions");
        const confirmBtn = el("button", "fc-btn fc-btn-primary", "Confirm 15m pause");
        confirmBtn.id = "fc-emergency-confirm-btn";
        confirmBtn.disabled = true;
        confirmBtn.addEventListener("click", async () => {
          const waitedSec = Math.floor((Date.now() - emergencyStartedAtMs) / 1000);
          const res = startEmergencyPause(
            state,
            emergencyTypedPhrase,
            waitedSec,
            Date.now(),
            getEmergencyWaitSeconds()
          );
          if (res.ok) {
            state = res.state;
            emergencyOpen = false;
            emergencyStartedAtMs = 0;
            emergencyTypedPhrase = "";
            statusFeedback = { text: "", tone: "" };
            await saveStateToDisk(true);
            renderAll(true);
          } else {
            statusFeedback = { text: res.reason, tone: "error" };
            updateOverlayControlsInPlace(entry);
          }
        });
        emActions.appendChild(confirmBtn);

        if (isDebugActive()) {
          const fillBtn = el("button", "fc-btn-debug", "Fill phrase");
          fillBtn.addEventListener("click", () => {
            emergencyTypedPhrase = EMERGENCY_PHRASE;
            input.value = EMERGENCY_PHRASE;
            updateEmergencyCountdownInPlace(Date.now());
          });
          emActions.appendChild(fillBtn);
        }
        emBox.appendChild(emActions);
        overlayChromeEl.appendChild(emBox);
      }

      updateEmergencyCountdownInPlace(Date.now());
    }

    function renderModal() {
      if (!popoverBackdropEl || !popoverEl) return;
      if (!modalOpen) {
        popoverBackdropEl.dataset.visible = "false";
        return;
      }

      popoverBackdropEl.dataset.visible = "true";
      popoverEl.replaceChildren();

      const nowMs = Date.now();
      const mode = getEffectiveMode(state, config, nowMs);

      const header = el("div", "fc-pop-header");
      const titleWrap = el("div", "");
      titleWrap.appendChild(el("div", "fc-pop-title", "Forcecode"));
      if (config.handle) {
        titleWrap.appendChild(el("div", "fc-pop-handle", `@${config.handle}`));
      }
      header.appendChild(titleWrap);

      const closeBtn = el("button", "fc-btn fc-btn-ghost fc-btn-sm", "Close");
      closeBtn.addEventListener("click", () => {
        modalOpen = false;
        renderModal();
      });
      header.appendChild(closeBtn);
      popoverEl.appendChild(header);

      if (mode === "setup") {
        popoverEl.appendChild(
          el(
            "p",
            "fc-curtain-desc",
            "Set your Codeforces handle in Sine → Forcecode preferences to enable the Daily Gate and Heat Meter."
          )
        );
        const actions = el("div", "fc-actions");
        const openPrefsBtn = el("button", "fc-btn fc-btn-primary fc-btn-sm", "Open preferences");
        openPrefsBtn.addEventListener("click", () => {
          modalOpen = false;
          renderModal();
          openUrlInTab("about:preferences", { reusePrefix: true });
        });
        actions.appendChild(openPrefsBtn);
        popoverEl.appendChild(actions);
        return;
      }

      // Compact heat meter section
      const meterWrap = el("div", "fc-pop-meter");
      const topRow = el("div", "fc-pop-row");
      const heatLabel = el("span", "", "Heat ");
      const heatStrong = el("strong", "", `${Math.round(state.heat)}%`);
      heatStrong.id = "fc-modal-heat-val";
      heatLabel.appendChild(heatStrong);
      topRow.appendChild(heatLabel);
      topRow.appendChild(
        el("span", "", `Streak ${state.daily.currentStreak}d · Locks ${state.locksCompletedToday}`)
      );
      meterWrap.appendChild(topRow);

      const track = el("div", "fc-meter-track");
      const fill = el("div", "fc-meter-fill");
      fill.id = "fc-modal-meter-fill";
      fill.style.width = `${Math.min(100, Math.max(0, state.heat))}%`;
      fill.dataset.tone = state.heat >= 85 ? "danger" : state.heat >= 60 ? "warn" : "";
      track.appendChild(fill);
      meterWrap.appendChild(track);

      const idleSec = Math.floor(getIdleTimeMs() / 1000);
      const beh = state.lastBehavior || { label: "Idle", multiplier: 0 };
      const behText = beh.multiplier > 0 ? `${beh.label} ${beh.multiplier}×` : beh.label;
      const liveSummary = el(
        "div",
        "fc-pop-row",
        `${behText} · Idle ${idleSec}s/${config.idleSeconds}s · ${state.recentVisitTimestamps.length} visits (30m)`
      );
      liveSummary.id = "fc-modal-live-summary";
      meterWrap.appendChild(liveSummary);
      popoverEl.appendChild(meterWrap);

      // Daily problem section
      if (config.dailyEnabled) {
        popoverEl.appendChild(el("div", "fc-pop-divider"));

        const dailyWrap = el("div", "fc-pop-problem");
        const metaLine = state.daily.problem
          ? `${state.daily.completed ? "Daily solved" : "Daily"} · ${problemKey(
              state.daily.problem
            )} · ${state.daily.problem.rating || ""}`
          : `Daily · ${state.daily.dateKey}`;
        dailyWrap.appendChild(el("div", "fc-pop-handle", metaLine));
        dailyWrap.appendChild(
          el(
            "div",
            "fc-pop-problem-name",
            state.daily.problem ? state.daily.problem.name : "Fetching problem…"
          )
        );
        popoverEl.appendChild(dailyWrap);

        const dailyActions = el("div", "fc-actions");
        if (state.daily.problem) {
          const vscodeDaily = el(
            "button",
            "fc-btn fc-btn-primary fc-btn-sm",
            isLaunchingVscode ? "Opening…" : "VS Code"
          );
          vscodeDaily.disabled = isLaunchingVscode;
          vscodeDaily.addEventListener("click", () => handleOpenInVscode(state.daily.problem));
          dailyActions.appendChild(vscodeDaily);

          if (isLaunchingVscode && config.vscodeUseCph) {
            const cppNowDaily = el("button", "fc-btn fc-btn-ghost fc-btn-sm", "Open .cpp now");
            cppNowDaily.addEventListener("click", () => abortVscodeLaunch("fallback"));
            dailyActions.appendChild(cppNowDaily);
          }

          const openDaily = el("button", "fc-btn fc-btn-sm", "Open CF");
          openDaily.addEventListener("click", () => {
            modalOpen = false;
            renderModal();
            openProblemTab(state.daily.problem);
          });
          dailyActions.appendChild(openDaily);

          if (!state.daily.completed) {
            const verifyDaily = el(
              "button",
              "fc-btn fc-btn-sm",
              isVerifying ? "Checking…" : "Check AC"
            );
            verifyDaily.disabled = isVerifying;
            verifyDaily.addEventListener("click", () => handleVerify("daily"));
            dailyActions.appendChild(verifyDaily);

            const rerollDaily = el(
              "button",
              "fc-btn fc-btn-ghost fc-btn-sm",
              canReroll(state.daily) ? "Reroll" : "Used"
            );
            rerollDaily.disabled = !canReroll(state.daily) || isVerifying;
            rerollDaily.addEventListener("click", () => handleReroll("daily"));
            dailyActions.appendChild(rerollDaily);
          }
        }

        const refreshCacheBtn = el("button", "fc-btn fc-btn-ghost fc-btn-sm", "Refresh");
        refreshCacheBtn.addEventListener("click", async () => {
          statusFeedback = { text: "Refreshing Codeforces cache…", tone: "" };
          renderModal();
          try {
            await loadOrFetchCfCache(true);
            statusFeedback = { text: "Cache refreshed.", tone: "success" };
          } catch (err) {
            statusFeedback = { text: `Refresh failed: ${err.message}`, tone: "error" };
          }
          renderModal();
        });
        dailyActions.appendChild(refreshCacheBtn);
        popoverEl.appendChild(dailyActions);
      }

      if (statusFeedback.text) {
        const msg = el("div", "fc-status-line", statusFeedback.text);
        if (statusFeedback.tone) msg.dataset.tone = statusFeedback.tone;
        popoverEl.appendChild(msg);
      }
    }

    function renderDebugDock(mode, urlMatch) {
      if (!debugDockEl) return;
      const active = isDebugActive();
      debugDockEl.dataset.visible = String(active);
      if (!active) return;

      if (debugIdleToggleBtn) {
        debugIdleToggleBtn.textContent = debugMockIdleMs != null ? "Real Idle" : "Sim Idle";
      }
      if (debugHandleBtn) {
        debugHandleBtn.style.display = config.handle ? "none" : "";
      }
      if (debugTelemetryEl) {
        const idleSec = Math.floor(getIdleTimeMs() / 1000);
        const beh = state.lastBehavior || { behavior: "idle", multiplier: 0 };
        const tScroll = lastTelemetry ? `${lastTelemetry.recentScrollPx15s}px` : "n/a";
        const tReel = lastTelemetry ? `${lastTelemetry.reelSwitches60s}/m` : "n/a";
        const tChat = lastTelemetry ? String(Boolean(lastTelemetry.isChatTyping)) : "n/a";
        const visits = state.recentVisitTimestamps.length;
        const nextSpike = getRecheckSpikeForVisitCount(visits + 1, config);
        const dwell = Math.round(state.pendingVisitActiveSec || 0);
        const commitSec = config.recheckCommitSeconds;
        const scrollPx = Math.round(state.pendingVisitScrollPx || 0);
        const commitPx = config.recheckCommitScrollPx;
        const dailyInfo = state.daily.completed
          ? `solved (${state.daily.currentStreak}d)`
          : state.daily.problem
          ? problemKey(state.daily.problem)
          : "unassigned";
        const lockInfo = state.lock.active
          ? problemKey(state.lock.problem) || "assigning"
          : "off";
        debugTelemetryEl.textContent =
          `mode=${mode} | heat=${state.heat.toFixed(1)}% | ${beh.behavior}(${beh.multiplier}x) | idle=${idleSec}s/${config.idleSeconds}s${
            debugMockIdleMs != null ? " [SIM]" : ""
          } | tel=${lastTelemetry ? "ok" : "wait"}\n` +
          `url=${urlMatch.kind}${urlMatch.platform ? `(${urlMatch.platform})` : ""} | scroll15s=${tScroll} | reelSw=${tReel} | chat=${tChat} | mom=${Math.round(
            state.continuousScrollSeconds || 0
          )}s\n` +
          `visits30m=${visits} (next +${nextSpike}) | dwell=${dwell}s/${commitSec}s (${scrollPx}/${commitPx}px) | daily=${dailyInfo} | lock=${lockInfo}`;
      }
    }

    function updateModalMetricsInPlace() {
      if (!modalOpen || !popoverEl) return;
      const heatNode = popoverEl.querySelector("#fc-modal-heat-val");
      const fillNode = popoverEl.querySelector("#fc-modal-meter-fill");
      const summaryNode = popoverEl.querySelector("#fc-modal-live-summary");
      if (heatNode) heatNode.textContent = `${Math.round(state.heat)}%`;
      if (fillNode) {
        fillNode.style.width = `${Math.min(100, Math.max(0, state.heat))}%`;
        fillNode.dataset.tone = state.heat >= 85 ? "danger" : state.heat >= 60 ? "warn" : "";
      }
      if (summaryNode) {
        const idleSec = Math.floor(getIdleTimeMs() / 1000);
        const beh = state.lastBehavior || { label: "Idle", multiplier: 0 };
        const behText = beh.multiplier > 0 ? `${beh.label} ${beh.multiplier}×` : beh.label;
        summaryNode.textContent = `${behText} · Idle ${idleSec}s/${config.idleSeconds}s · ${state.recentVisitTimestamps.length} visits (30m)`;
      }
    }

    function renderAll(forceOverlay = false) {
      const nowMs = Date.now();
      const mode = getEffectiveMode(state, config, nowMs);
      const currentUrl = getCurrentTabUrl();
      const urlMatch = classifyUrl(currentUrl, config);
      const blocked = isUrlBlocked(urlMatch, mode, config);

      renderToolbarAndHud(mode, urlMatch, nowMs);
      renderOverlay(mode, blocked, forceOverlay);
      renderDebugDock(mode, urlMatch);
      if (modalOpen) {
        if (forceOverlay) {
          renderModal();
        } else {
          updateModalMetricsInPlace();
        }
      }
    }

    function ensureTelemetryFrameInjected(browser) {
      if (!browser) return;
      const url = browser.currentURI?.spec || "";
      const match = classifyUrl(url, config);
      if (match.kind !== "feed") return;

      const loader = browser.frameLoader;
      if (!loader || injectedFrameLoaders.has(loader)) return;

      try {
        browser.messageManager?.loadFrameScript(TELEMETRY_FRAME_SCRIPT, false);
        injectedFrameLoaders.add(loader);
        debugLog("Injected telemetry frame", { platform: match.platform, host: match.hostname });
      } catch (err) {
        debugLog("Failed injecting telemetry frame", { error: err.message }, "error");
      }
    }

    function ensureCfFrameInjected(browser) {
      if (!browser) return;
      const url = browser.currentURI?.spec || "";
      const match = classifyUrl(url, config);
      if (match.kind !== "codeforces") return;

      const loader = browser.frameLoader;
      if (!loader || injectedCfFrameLoaders.has(loader)) return;

      try {
        browser.messageManager?.loadFrameScript(CF_CAPTURE_FRAME_SCRIPT, false);
        injectedCfFrameLoaders.add(loader);
        debugLog("Injected CF theme/capture frame", { host: match.hostname });
      } catch (err) {
        debugLog("Failed injecting CF frame", { error: err.message }, "error");
      }
    }

    function consumeTelemetryForBrowser(browser, nowMs = Date.now()) {
      if (!browser) return null;
      const entry = browserTelemetry.get(browser);
      if (!entry || nowMs - entry.ts > TELEMETRY_STALE_MS) {
        return null;
      }

      const snapshot = {
        scrollDeltaPx: entry.consumed ? 0 : entry.scrollDeltaPx,
        recentScrollPx15s: entry.recentScrollPx15s,
        reelSwitches60s: entry.reelSwitches60s,
        isChatTyping: Boolean(entry.isChatTyping),
        url: entry.url,
        ts: entry.ts,
      };
      entry.scrollDeltaPx = 0;
      entry.consumed = true;
      return snapshot;
    }

    const telemetryListener = {
      receiveMessage(message) {
        if (message?.name !== TELEMETRY_MESSAGE) return;
        const browser = message.target;
        if (!browser) return;

        const data = message.data || {};
        const prev = browserTelemetry.get(browser);
        const accumulatedDelta =
          (prev && !prev.consumed ? Number(prev.scrollDeltaPx || 0) : 0) +
          Number(data.scrollDeltaPx || 0);

        browserTelemetry.set(browser, {
          scrollDeltaPx: accumulatedDelta,
          recentScrollPx15s: Number(data.recentScrollPx15s || 0),
          reelSwitches60s: Number(data.reelSwitches60s || 0),
          isChatTyping: Boolean(data.isChatTyping),
          url: String(data.url || ""),
          ts: Number(data.ts || Date.now()),
          consumed: false,
        });
      },
    };

    async function onTick() {
      if (!stateLoaded || isTicking) return;
      isTicking = true;

      try {
        const nowMs = Date.now();
        const isFocusedWindow = Services.focus.activeWindow === window;
        const isPrimary = isPrimaryWindow();

        // Only the focused window (or most recent window when Zen is unfocused) advances the heat/cooldown ticker
        if (isPrimary) {
          const deltaSec =
            lastTickAtMs > 0 ? Math.max(1, Math.round((nowMs - lastTickAtMs) / 1000)) : 1;
          lastTickAtMs = nowMs;

          const selectedBrowser = gBrowser?.selectedBrowser;
          ensureTelemetryFrameInjected(selectedBrowser);
          ensureCfFrameInjected(selectedBrowser);
          const telemetry = consumeTelemetryForBrowser(selectedBrowser, nowMs);
          lastTelemetry = telemetry;

          const result = tickState(
            state,
            {
              nowMs,
              deltaSec,
              windowFocused: isFocusedWindow,
              windowHidden: Boolean(document.hidden),
              idleTimeMs: getIdleTimeMs(),
              url: getCurrentTabUrl(),
              telemetry,
            },
            config
          );

          state = result.state;

          if (result.events.length > 0) {
            debugLog(
              "Events",
              {
                events: result.events,
                mode: result.mode,
                behavior: result.behaviorProfile?.behavior,
                heat: Number(state.heat.toFixed(1)),
              },
              "event"
            );
          } else {
            const tickSig = `${result.mode}|${result.behaviorProfile?.behavior}|${Math.floor(state.heat / 5)}`;
            if (tickSig !== lastLoggedTickSignature) {
              lastLoggedTickSignature = tickSig;
              debugLog("Tick state", {
                mode: result.mode,
                behavior: result.behaviorProfile?.behavior,
                mult: result.behaviorProfile?.multiplier,
                heat: Number(state.heat.toFixed(1)),
                scroll15s: telemetry?.recentScrollPx15s ?? null,
                reelSw: telemetry?.reelSwitches60s ?? null,
                idleSec: Math.floor(getIdleTimeMs() / 1000),
              });
            }
          }

          const significantEvent =
            result.events.includes("lock_triggered") ||
            result.events.includes("daily_rollover") ||
            result.events.includes("emergency_pause_expired");

          if (significantEvent) {
            await saveStateToDisk(true);
            await ensureRequiredProblemsAssigned();
          } else if (
            Math.abs(state.heat - lastSavedHeat) >= 1 &&
            nowMs - lastDiskSaveAtMs >= 5000
          ) {
            await saveStateToDisk(false);
          }

          await ensureRequiredProblemsAssigned();
        }

        renderAll(false);
      } finally {
        isTicking = false;
      }
    }

    // Event listeners & observers
    const progressListener = {
      onLocationChange(browser) {
        const target = browser || gBrowser?.selectedBrowser;
        ensureTelemetryFrameInjected(target);
        ensureCfFrameInjected(target);
        const url = getCurrentTabUrl();
        const match = classifyUrl(url, config);
        debugLog("Navigation", { kind: match.kind, platform: match.platform, mult: match.multiplier, host: match.hostname });
        renderAll(false);
      },
    };

    const stateObserver = {
      async observe(_subject, topic, data) {
        if (topic !== OBS_TOPIC || data === winId) return;
        await loadStateFromDisk();
        lastTickAtMs = Date.now();
        renderAll(true);
      },
    };

    async function onWindowActivate() {
      if (!stateLoaded) return;
      await loadStateFromDisk();
      lastTickAtMs = Date.now();
      renderAll(false);
    }

    function syncDebugGlobal() {
      if (isDebugActive()) {
        window.ForcecodeDebug = {
          getState: () => structuredClone(state),
          getConfig: () => structuredClone(config),
          getTelemetry: () => (lastTelemetry ? { ...lastTelemetry } : null),
          getLogs: () => [...debugLogs],
          getCurrentUrl: getCurrentTabUrl,
          classifyCurrentUrl: () => classifyUrl(getCurrentTabUrl(), config),
          addHeat: debugAddHeat,
          triggerLock: debugTriggerLock,
          mockDailyAC: debugMockDailyAC,
          mockLockAC: debugMockLockAC,
          resetState: debugResetState,
          setMockIdleMs: (ms) => {
            debugMockIdleMs = ms == null ? null : Number(ms);
            renderAll(true);
          },
        };
      } else if (window.ForcecodeDebug) {
        delete window.ForcecodeDebug;
      }
    }

    const prefObserver = {
      observe() {
        config = readPreferences();
        resetCfAssignBackoff();
        syncDebugGlobal();
        debugLog("Preferences updated", config);
        ensureRequiredProblemsAssigned();
        renderAll(true);
      },
    };

    function onTabSelect() {
      const selectedBrowser = gBrowser?.selectedBrowser;
      ensureTelemetryFrameInjected(selectedBrowser);
      ensureCfFrameInjected(selectedBrowser);
      const url = getCurrentTabUrl();
      const match = classifyUrl(url, config);
      debugLog("Tab selected", { kind: match.kind, platform: match.platform, host: match.hostname });
      renderAll(false);
    }

    let tickTimer = null;

    function cleanup() {
      abortVscodeLaunch("cancel");
      destroyEmbeddedBrowser();
      if (tickTimer) {
        clearInterval(tickTimer);
        tickTimer = null;
      }
      try {
        gBrowser?.removeTabsProgressListener(progressListener);
        gBrowser?.tabContainer?.removeEventListener("TabSelect", onTabSelect);
        window.removeEventListener("activate", onWindowActivate);
      } catch {}
      try {
        Services.obs.removeObserver(stateObserver, OBS_TOPIC);
        Services.prefs.removeObserver(PREF_BRANCH, prefObserver);
      } catch {}
      try {
        window.messageManager?.removeMessageListener(TELEMETRY_MESSAGE, telemetryListener);
        window.messageManager?.removeMessageListener(CF_PROBLEM_HTML_MESSAGE, cfCaptureListener);
        window.messageManager?.removeMessageListener(CF_CAPTURE_DEBUG_MESSAGE, cfCaptureListener);
        window.messageManager?.broadcastAsyncMessage("Forcecode:StopTelemetry", {});
        window.messageManager?.broadcastAsyncMessage(CF_STOP_CAPTURE_MESSAGE, {});
      } catch {}
      toolbarBtn?.remove();
      viewportLayer?.remove();
      debugDockEl?.remove();
      if (window.ForcecodeDebug) {
        delete window.ForcecodeDebug;
      }
      delete window.__FORCECODE_INITIALIZED__;
    }

    async function boot() {
      mountChromeUI();
      await loadStateFromDisk();

      try {
        window.messageManager?.addMessageListener(TELEMETRY_MESSAGE, telemetryListener);
        window.messageManager?.addMessageListener(CF_PROBLEM_HTML_MESSAGE, cfCaptureListener);
        window.messageManager?.addMessageListener(CF_CAPTURE_DEBUG_MESSAGE, cfCaptureListener);
        ensureTelemetryFrameInjected(gBrowser?.selectedBrowser);
        ensureCfFrameInjected(gBrowser?.selectedBrowser);
        for (const tab of gBrowser?.tabs || []) {
          ensureCfFrameInjected(tab?.linkedBrowser);
        }
        debugLog(
          "Content telemetry listener ready",
          {
            script: TELEMETRY_FRAME_SCRIPT.startsWith("data:")
              ? "inline:telemetry-frame.js"
              : TELEMETRY_FRAME_SCRIPT,
          },
          "event"
        );
      } catch (err) {
        debugLog("Content telemetry listener error", { error: err.message }, "error");
      }

      syncDebugGlobal();
      debugLog(
        "Booted Forcecode",
        {
          debugBuild: typeof __FORCECODE_DEBUG_BUILD__ !== "undefined" && __FORCECODE_DEBUG_BUILD__,
          handle: config.handle || "(unset)",
          mode: getEffectiveMode(state, config, Date.now()),
        },
        "event"
      );

      gBrowser?.addTabsProgressListener(progressListener);
      gBrowser?.tabContainer?.addEventListener("TabSelect", onTabSelect);
      window.addEventListener("activate", onWindowActivate);
      Services.obs.addObserver(stateObserver, OBS_TOPIC);
      Services.prefs.addObserver(PREF_BRANCH, prefObserver);

      if (typeof window.addUnloadListener === "function") {
        window.addUnloadListener(() => cleanup());
      } else {
        window.addEventListener("unload", cleanup, { once: true });
      }

      lastTickAtMs = Date.now();
      await ensureRequiredProblemsAssigned();
      renderAll(true);

      tickTimer = window.setInterval(() => {
        onTick().catch((err) => debugLog("Tick error", { error: err.message }, "error"));
      }, 1000);
    }

    const start = () => {
      boot().catch((err) => console.error("[Forcecode] Boot error:", err));
    };

    if (document.readyState === "complete" || document.readyState === "interactive") {
      start();
    } else {
      window.addEventListener("load", start, { once: true });
    }
  }

  initForcecodeWindow();
})();
