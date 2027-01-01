# 14. Uploads, live messages, email and payments

## File uploads

A form with `enctype="multipart/form-data"` fills `request.files`. Each file has a `name` and a `size`.

| Function | Does |
|---|---|
| `save_upload(file)` | keeps it in `uploads/` under a random name, and returns that name |
| `send_upload(name)` | return this from your page function to send the file |
| `delete_upload(name)` | removes it |

Accepted: png, jpg, gif, webp, pdf, txt, csv, mp3, wav, mp4, mov, webm. HTML, SVG, JavaScript and `.saral` files are refused. Pictures are shown; everything else is downloaded. A request holds at most 10 MB and 5 files, and `uploads/` at most 500 MB. No virus scan is done.

`send_upload()` sends the file to whoever asks your page for it. If a file is private, check who is signed in first.

## Live messages (WebSocket)

```saralscript
fn socket(event):
  if event.type == "open":
    ws_join(event.client, "room")
  if event.type == "message":
    ws_broadcast("room", { text: event.text })
fn app(request):
  ret "<script src=\"/chat.js\"></script>"

on_socket(socket)
serve(3000, app)
```

In `public/chat.js`, connect with `new WebSocket("ws://" + location.host + "/ws")` (`wss://` online). The event has `type` (`"open"`, `"message"`, `"close"`), `client`, `text`, `session` and `ip`.

`ws_send(client, value)` sends to one visitor and `ws_broadcast(room, value)` to a room. A value that is not text is sent as JSON. Check `event.session` to know who is speaking. Limits: 16 KB a message, 20 messages a second, 20 connections from one address, 500 in all.

## Email

Uses [Resend](https://resend.com). Make an account, verify your domain there, then:

```bash
RESEND_API_KEY=re_... SARALSCRIPT_EMAIL_FROM="App <hello@yourdomain.com>" saralscript --web --email app.saral
```

```saralscript
send_email("asha@example.com", "Welcome", "Your account is ready.")
```

One address at a time. Limits: 3 a request, 10 an hour for one visitor, 100 an hour in all.

## Payments

Uses [Razorpay payment links](https://razorpay.com/docs/api/payments/payment-links), in Indian rupees. The amount is in paise (100 paise is 1 rupee).

```bash
RAZORPAY_KEY_ID=rzp_test_... RAZORPAY_KEY_SECRET=... saralscript --web --payments app.saral
```

```saralscript
link = payment_link(49900, "Order 1")
pr link.url
pr payment_status(link.id).paid
```

Send the buyer to `link.url`. Before you give anything, ask `payment_status(id).paid` from your server, for the link you saved with that order. Never trust the price or "paid" from the browser.

`--payments` accepts only test keys. Real money needs `--payments=live`.

Email and payments have been tested against stand-ins only, not with real Resend or Razorpay accounts. Try them with your own test keys before you rely on them.

Next: [Putting your app online](15-putting-online.md)
