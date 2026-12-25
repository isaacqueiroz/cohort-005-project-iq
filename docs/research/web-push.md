# What web push needs from Cadence

Research for [issue #4](https://github.com/isaacqueiroz/cohort-005-project-iq/issues/4). Checked 25 December 2026.

Numbers in brackets point to [Sources](#sources). **Inference** marks a conclusion drawn from the sources rather than stated by one. **Untested** marks something only a real phone can settle. Nothing here was run on a device.

## In short

- Web push works on Android Chrome in an ordinary tab. On iPhone it works only in a web app added to the Home Screen, on iOS 16.4 or later.
- Cadence needs a web app manifest, PNG icons, a small hand-written service worker, a VAPID key pair, a table of push subscriptions, a server-side sender, and a stable HTTPS origin.
- React Router 8 provides none of the PWA pieces, but none of them needs a plugin.
- Every push must show a visible notification. Silent "refresh the data" pushes are not available.
- A subscription belongs to a browser install on one origin, not to a User. Cadence has to keep the two linked and unlinked itself.

## 1. Platform support and limits

| | Android (Chrome, Samsung Internet, Firefox) | iPhone and iPad |
|---|---|---|
| Push in a browser tab | Yes [1] | No. Home Screen web app only [1][2] |
| Minimum version | Any current browser [1] | iOS/iPadOS 16.4 [2] |
| Install | Optional. Chromium can offer it with `beforeinstallprompt` [1][3] | Required. Manual, from the Share menu; no install prompt API [1][2] |
| Inside in-app browsers (WebView) | No [1] | No [1] |
| Action buttons, custom icon or image | Supported in Chrome [1] | Not supported [1] |
| Replacing a shown notification by `tag` | Supported [1] | Not supported [1] |
| App icon badge count | No `setAppBadge` [1] | `setAppBadge` / `clearAppBadge` [1][2][4] |

### iPhone install

- Push permission and subscription exist only after the Student adds Cadence to the Home Screen and opens it from that icon. In a Safari tab, `Notification` is undefined [1]. Code must feature-detect, not sniff the browser [2].
- Since iOS 16.4, Chrome, Edge, Firefox and Orion can also add to the Home Screen, not just Safari [5].
- On iOS 26, any site added to the Home Screen opens as a web app by default, with or without a manifest, but the user can switch "Open as Web App" off [6]. Keep the manifest with `display: "standalone"` anyway: it is required on iOS 16.4 to 18 [2], and compatibility data still lists a non-default `display` as the condition for `Notification` [1].
- There is no API to start the install, so Cadence has to show its own instructions [1].
- **The installed app has its own cookies and storage**, separate from Safari [7][8]. A Student who signed in through Safari is signed out in the Home Screen app.

### What iOS does with notifications

- Safari does not support invisible push. A push that does not show a notification promptly gets the site's permission revoked [4].
- Focus modes and Notification settings apply to the web app as to a native one. The manifest `id` is used to sync Focus settings across devices [2].
- No Apple Developer Program membership is needed [2][4].

### Tapping a notification on iPhone is unreliable

This is the biggest practical risk found.

- Compatibility data marks `notificationclick` as unsupported on iOS [1]. That overstates it: people report it working [9][10].
- WebKit bug 268797, still being reproduced on iOS 27.2.1 (November and December 2026), describes taps that only bring the app forward: the handler does not run, or the app does not navigate [9].
- Bug 263687 (`openWindow` landing on the start page) is still open, though a commenter could not reproduce it on iOS 27.0.1 [10].
- Declarative Web Push (below) lets the system open a URL itself. It works from a closed app, but one report has the same failure after the app has sat in the background for hours [9].

**Inference:** the design should not depend on the tap reaching the right page. The in-app inbox is the reliable way to get from a push to its subject.

### Android

- Chrome shows notifications only from a service worker (`registration.showNotification()`), not `new Notification()` [1].
- Delivery while a phone is dozing depends on priority. Send `Urgency: high` for anything that should arrive at once [11][12]. **Inference:** reminders and milestones can go at `normal`.
- **Untested:** how manufacturer battery settings delay delivery. No primary source for web push was found.

## 2. Service worker and manifest with React Router 8

The app runs React Router 8.3.0 in framework mode with `ssr: true` on Vite 7.3, served by `react-router-serve`. React Router's configuration has no service worker or manifest option [13].

### No plugin needed

Push needs a worker that handles `push` and `notificationclick`. It does not need offline caching.

- `public/sw.js`, plain JavaScript, served at `/sw.js`. A worker's default scope is its own directory [14], so this covers the whole app.
- `public/manifest.webmanifest`, linked from `app/root.tsx` through `links`.
- Register in client code, for example a `useEffect` in `root.tsx`.

`react-router-serve` serves `public/` with a one-hour `maxAge` [15]. That does not delay worker updates: the default `updateViaCache: "imports"` skips the HTTP cache for the main script [14].

`vite-plugin-pwa` 2.0.0 is the usual alternative. There is a third-party report of it writing the worker to the wrong directory under React Router 8's build [16] (not verified here), and `@vite-pwa/react-router` is at 0.0.6 [17]. It only earns its place if Cadence later wants offline support.

### Manifest

Chromium's install requirements [3][5]:

```json
{
  "id": "/",
  "name": "Cadence",
  "short_name": "Cadence",
  "start_url": "/",
  "display": "standalone",
  "icons": [
    { "src": "/icons/192.png", "type": "image/png", "sizes": "192x192" },
    { "src": "/icons/512.png", "type": "image/png", "sizes": "512x512" }
  ]
}
```

`public/` holds only `favicon.svg` today, so the PNG icons have to be made. An `apple-touch-icon` link is also worth adding (convention, not checked against a source).

A service worker is not required for installability [5], only for push handling.

### Sketch of the worker

```js
self.addEventListener("push", (event) => {
  const { notification } = event.data.json();
  event.waitUntil(
    self.registration.showNotification(notification.title, {
      body: notification.body,
      data: { url: notification.navigate },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(clients.openWindow(event.notification.data.url));
});
```

The `showNotification` promise must be inside `waitUntil`, or Chrome may show its own "This site has been updated in the background" notice [18].

### Declarative Web Push

On iOS and macOS Safari 18.4+, a push whose JSON has `"web_push": 8030` and a `notification` with a `title` and a `navigate` URL is displayed by the system without running a worker, and causes no silent-push penalty [19]. The format is now in the W3C Push API draft [20]. Other browsers deliver the same JSON to the `push` handler.

**Recommendation:** use this JSON shape for every payload, with the worker above as the fallback. One server format then serves both.

**Untested:** WebKit's explainer proposes `Content-Type: application/notification+json` on the push request [21], while the W3C draft describes detection from the JSON itself [20]. The `web-push` library always sends `application/octet-stream` for a payload and overwrites any custom value [22]. A prototype should confirm iOS treats such a message as declarative.

## 3. VAPID keys and the server library

- VAPID is a P-256 key pair. Each request carries a JWT signed with it (ES256), whose `aud` is the push service's origin and whose `exp` is at most 24 hours ahead [23].
- Generate the pair once. The public key goes to the browser as `applicationServerKey`; the private key is a server secret. A subscription is tied to the key, so **changing keys means every Student has to subscribe again** [23].
- Apple rejects a key mismatch (`VapidPkHashMismatch`) and a bad subject or expiry (`BadJwtToken`), and asks that the JWT not be refreshed more than once an hour [4].
- The subject must be a real `mailto:` or `https:` address. Apple rejects `localhost` subjects, which matters in development [22][24].

### Library

[`web-push`](https://github.com/web-push-libs/web-push) is the standard Node library. Version 4.0.0 (November 2026) is ESM-only and requires Node 16 or later [24][25]. It generates keys, encrypts the payload, signs the JWT and sends; a failed send rejects with `statusCode`, `headers` and `body` [24]. `@types/web-push` is at 3.6.4 [17], so check the types against 4.0.

Its default TTL is four weeks and its default urgency `normal` [22][24]. Set both per kind of Notification: a week-old "you've gone quiet" reminder is not worth delivering.

No Firebase project or Apple account is needed: the server POSTs to whatever endpoint the subscription holds [4][26].

### Limits per message

- Payload: keep it under 4 KB. Push services need not accept more [27], and Apple's limit is 4 KB [4].
- `TTL` is required; Apple keeps a message 30 days at most, and stores only a limited number for an offline device [4][27].
- `Topic` (32 characters) replaces an undelivered message with the same topic. It does not replace one already shown [27].

## 4. Subscriptions: storage, expiry and failure

### What to store

One row per subscription: `endpoint` (unique), `p256dh`, `auth`, User, and useful dates. A Student with a phone and a laptop has two. Treat the endpoint as a secret: it is a capability URL [27].

### Ways a subscription ends

- The push service may expire one at any time [27].
- The Student revokes permission or removes the app; the browser deactivates the subscription [20].
- iOS revokes permission after pushes that show nothing [4].
- Chrome removes permission from rarely visited, high-volume sites. Installed web apps are exempt [28].
- The service worker registration is removed [20], or the site's origin or VAPID key changes [23].

`expirationTime` is usually `null` and cannot be relied on [20]. `pushsubscriptionchange` is not available on iOS [1].

**Inference:** on each app start, call `pushManager.getSubscription()` and re-send the result to the server. That repairs a changed or lost row on every platform.

### Responses when sending

| Status | Meaning | Action |
|---|---|---|
| 201 | Accepted [4] | None. It does not prove the device showed it. |
| 404, 410 | Subscription gone [26][27] (Apple: 410 expired [4]) | Delete the row |
| 400, 403 | Bad request or VAPID problem [4][23] | A server bug. Log it; do not delete rows |
| 413 | Payload too large [4] | Shorten it |
| 429 | Rate limited [4][27] | Back off, honouring `Retry-After` |
| 5xx | Push service fault [4] | Retry later with backoff |

`web-push` does not retry [22], so retries are Cadence's job. Chrome also rate-limits sites that push a lot with little engagement [29].

### A User is not a subscription

**Inference**, from the subscription being held by the service worker registration and not by the session [20]:

- On sign-out, delete the server row (or unsubscribe). Otherwise a shared device keeps receiving the previous Student's notifications.
- On sign-in, attach the existing subscription to the new User. The DevUI user switcher makes this easy to hit in development.

## 5. Permission prompts

- Ask only from a tap or click. iOS requires it, and the subscribe call should run directly in the gesture handler [2][4]. Firefox for Android requires it too [1].
- A denial is sticky: later calls return `denied` without asking again [30]. The Student has to change it in browser or system settings. **Inference:** show Cadence's own explanation first, and call the browser prompt only after the Student says yes to that.
- Chrome may show a quiet indicator instead of a prompt, for users who often deny and for sites with low accept rates [31][32]. Treat "no answer" as normal.
- `userVisibleOnly: true` is required in practice: Chrome refuses a subscription without it [40], and iOS revokes permission for silent pushes [4].
- Permission is per browser and device, so it cannot be stored as a fact about the Student.

So the opt-in has these states to design: not installed (iPhone), not supported, not yet asked, denied, and granted but not subscribed.

## 6. Testing on a real phone

Service workers and push need HTTPS or `localhost`; `http://192.168.x.x` does not count [33].

### Android

- Turn on USB debugging, open `chrome://inspect/#devices`, and forward the phone's `localhost:5173` to the dev server [34][35]. `localhost` is a secure context, and DevTools can inspect the worker.

### iPhone

iPhone needs real HTTPS, so use a tunnel, for example `cloudflared tunnel --url http://localhost:5173` [36].

- Vite refuses unknown hostnames. Add the tunnel's domain to `server.allowedHosts`, for example `".trycloudflare.com"` [37].
- A quick tunnel gets a new hostname every run [36]. Each one is a new origin, so the app must be added and subscribed again. **Inference:** a named tunnel or a hosted staging copy is worth it for anything beyond one session.
- Quick tunnels do not support Server-Sent Events [36]. This matters if the live inbox uses SSE.
- **A tunnel is public.** Cadence signs anyone in by email and has a user-switching panel in development. Restrict access (`--allowed-mail`) [36] or use throwaway data, and stop the tunnel afterwards. **Untested:** whether the email gate interferes with installing the app.
- Inspect from a Mac with Safari's Web Inspector, which can attach to Home Screen web apps [38].

### What to check on the device

- Cold start, background and foreground taps on iPhone [9].
- Whether signing in survives closing the installed app (see below).
- Declarative payloads sent through `web-push`.

## 7. What it demands of hosting

- **HTTPS on a stable domain.** Subscriptions and installs are tied to the origin; moving domain loses both. **Inference** from [20][33].
- **Outbound HTTPS** to the push services, including `*.push.apple.com` [4]. The push services never call Cadence.
- **The VAPID private key as a secret**, the same across deploys [23].
- **The SQLite file on persistent disk**, since it will hold subscriptions. **Inference.**
- **Sending outside the request.** An Announcement fans out to many endpoints, each a separate POST [27]. Web push has no scheduling: TTL only delays delivery to an offline device, so reminders need Cadence's own scheduled job.

Web push itself needs no long-lived connection. The live inbox is a separate choice.

## 8. Things in Cadence that get in the way

From reading the repository:

- `app/lib/session.ts` sets no `maxAge`, so the sign-in cookie is a session cookie, which the browser drops when its session ends [39]. **Inference, untested:** Students may be signed out of the installed app after it is closed, and a notification tap would land on a sign-in wall.
- The same cookie has a hard-coded secret and no `secure` flag. Both belong with the real sign-in work the map already requires before launch.
- Sign-out (`api.logout.ts`) only destroys the session. It is where a subscription would need to be removed.

## Sources

1. MDN browser-compat-data 8.1.14: https://github.com/mdn/browser-compat-data
2. WebKit, Web Push for Web Apps on iOS and iPadOS: https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/
3. web.dev, install criteria: https://web.dev/articles/install-criteria
4. Apple, Sending web push notifications in web apps and browsers: https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers
5. MDN, Making PWAs installable: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable
6. WebKit features in Safari 26.0: https://webkit.org/blog/17333/webkit-features-in-safari-26-0/
7. Apple WWDC23, What's new in web apps: https://developer.apple.com/videos/play/wwdc2023/10120/
8. WebKit, Tracking Prevention: https://webkit.org/tracking-prevention/
9. WebKit bug 268797: https://bugs.webkit.org/show_bug.cgi?id=268797
10. WebKit bug 263687: https://bugs.webkit.org/show_bug.cgi?id=263687
11. Firebase, message priority: https://firebase.google.com/docs/cloud-messaging/customize-messages/setting-message-priority
12. RFC 8030 section 5.3, Urgency: https://www.rfc-editor.org/rfc/rfc8030.html#section-5.3
13. React Router, react-router.config.ts: https://reactrouter.com/api/framework-conventions/react-router.config.ts
14. W3C Service Workers: https://w3c.github.io/ServiceWorker/
15. `@react-router/serve` 8.3.0, `dist/cli.js` (installed package)
16. Third-party pull request reporting the `vite-plugin-pwa` output path problem: https://github.com/cinderblock/bins/pull/17
17. npm registry: `vite-plugin-pwa`, `@vite-pwa/react-router`, `@types/web-push`
18. web.dev, handling push messages: https://web.dev/articles/push-notifications-handling-messages
19. WebKit, Meet Declarative Web Push: https://webkit.org/blog/16535/meet-declarative-web-push/
20. W3C Push API: https://w3c.github.io/push-api/
21. WebKit explainer, Declarative Web Push: https://github.com/WebKit/explainers/blob/main/DeclarativeWebPush/README.md
22. `web-push` 4.0.0 source, `src/web-push-lib.js` and `src/vapid-helper.js`
23. RFC 8292, VAPID: https://www.rfc-editor.org/rfc/rfc8292.html
24. `web-push` README: https://github.com/web-push-libs/web-push
25. `web-push` 4.0.0 release: https://github.com/web-push-libs/web-push/releases/tag/v4.0.0
26. web.dev, common push issues: https://web.dev/articles/push-notifications-common-issues-and-reporting-bugs
27. RFC 8030, HTTP Push: https://www.rfc-editor.org/rfc/rfc8030.html
28. Google, automatic notification permission removal: https://blog.google/chromium/automatic-notification-permission/
29. Chrome, web push rate limits: https://developer.chrome.com/blog/web-push-rate-limits
30. WHATWG Notifications, `requestPermission()`: https://notifications.spec.whatwg.org/ (the no-re-prompt behaviour follows the permission model; see also https://developer.mozilla.org/en-US/docs/Web/API/Notification/requestPermission_static)
31. Chromium blog, quieter notification prompts: https://blog.chromium.org/2020/01/introducing-quieter-permission-ui-for.html
32. Chrome, permission request chip: https://developer.chrome.com/blog/permissions-chip
33. MDN, Secure contexts: https://developer.mozilla.org/en-US/docs/Web/Security/Secure_Contexts
34. Chrome, remote debugging Android: https://developer.chrome.com/docs/devtools/remote-debugging
35. Chrome, access local servers: https://developer.chrome.com/docs/devtools/remote-debugging/local-server
36. Cloudflare Quick Tunnels: https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/
37. Vite server options: https://vite.dev/config/server-options
38. WebKit, enabling Web Inspector: https://webkit.org/web-inspector/enabling-web-inspector/
39. MDN, Set-Cookie: https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie
40. web.dev, subscribing a user: https://web.dev/articles/push-notifications-subscribing-a-user
