# Notification Center

A pluggable widget for Mendix 11 (React client): a bell with the number of unread notifications, a list that opens on click, and a pop-up message when a new notification arrives.

Widget ID: `mxdevease.notificationcenter.NotificationCenter`.

## Use it

1. Copy [`mxdevease.NotificationCenter.mpk`](../../TestApps/DevToolkitDemo/widgets/mxdevease.NotificationCenter.mpk) into the `widgets` folder of your app and press F4 in Studio Pro.
2. Create an entity `Notification`: `Title` and `Message` (String), `Type` (enumeration `Info`, `Success`, `Warning`, `Error`), `IsRead` (Boolean, default false), the system member `createdDate`, and an association to `System.User`.
3. Put the widget on a page, or in your own layout to have the bell on every page.
4. **Notifications**: a database source on `Notification` with the XPath `[Module.Notification_User = '[%CurrentUser%]']`. Select the attributes.
5. **On notification click**: a microflow that sets `IsRead` to true and commits with refresh in client.
6. **On mark all as read**: a microflow that does the same for all unread notifications of the current user.

To notify somebody, create a `Notification` for that user in any microflow. Put it in one sub-microflow, for example `SUB_Notification_Create(Recipient, Title, Message, Type)`, and call that everywhere.

**Security:** give the entity an access rule with the same XPath, so users only read their own notifications. Do not give the create microflow a module role: a user could then send any text to anybody from the browser. For nanoflows, make a separate microflow that always uses `$currentUser`.

**Ready-made module:** the demo app `TestApps/DevToolkitDemo` contains a module `Notifications` with the entity, access rule and microflows from the steps above. In Studio Pro, right-click the module, choose *Export module package* and import it into your app. Then give your user roles the module role `Notifications.User`.

## Properties

| Tab | Property | Default | What it does |
|---|---|---|---|
| General | Notifications, Title, Is read, Created on | required | Data source and attributes |
| | Message, Type | none | Second line; color and icon |
| | Refresh every (seconds) | 30 | 0 is off, the minimum is 5 |
| List | Visible notifications | 5 | How many are visible at once, the rest by scrolling. 0 uses all the free space |
| | Maximum notifications | 50 | The most that are loaded. Unread ones are loaded first |
| | Width, Maximum height (pixels) | 360, 0 | Size of the list. A height of 0 is no extra limit |
| | Position | Below, to the left | Four places around the bell. Opens on the other side when there is no space |
| Pop-up | Show pop-ups, Position | Yes, Top right | Top or bottom; left, center or right |
| | Distance from top or bottom (pixels) | 16 | Use more to keep pop-ups clear of the header and the bell |
| | Maximum pop-ups | 3 | Visible at once. A newer one replaces the oldest |
| | Hide after (seconds) | 6 | 0 keeps a message until it is closed |
| Events | On notification click, On mark all as read | none | Actions |
| | Close list on click | No | Use Yes when the click opens a page |
| Texts | Header, Empty list, Mark all as read, Unread, Close | English and Polish | |

## Good to know

- The widget asks the server for new notifications on the interval, one request each time. It stops while the browser tab is hidden and asks at once when the user comes back.
- A notification that the user's own microflow commits with refresh in client shows at once.
- The refresh is a normal request, so it may keep a session active. Keep this in mind when your app logs users out after inactivity (`EnableKeepAlive` off).
- The first load shows no pop-ups, only the badge. Every notification pops up once. When there are more than *Maximum notifications*, an older notification that moves into the list (because another one was read or deleted) does not pop up: only a notification with a later date than the ones seen before is new. When more arrive than *Maximum pop-ups*, the rest is only in the list.
- Pop-ups appear only on pages that have the widget. Put it in the layout to get them everywhere.
- Unread first needs a database source. With a microflow source, sort in the microflow.

## Development

```
npm install
npm test
npm run lint
npm run release     # dist/1.0.0/mxdevease.NotificationCenter.mpk
```

Author: Jurand21. Licence: MIT, see [LICENSE](LICENSE).
