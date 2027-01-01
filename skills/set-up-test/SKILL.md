---
name: set-up-test
description: Prepare the files of a website test with AI visitors - variants, target action, what happens when a form is sent, what may load from outside. Use before the first run on a site, when a variant is added, or when the check shows that a page is broken, blocked or shows its real address.
---

# Set up a test

The tool `init` of this plugin puts `test.json` and `visitors.json` into the folder you name. Its answer says where the description of every field is, `docs/config.md`. This is what matters most.

## The variants

- A folder with the built site (`"dir"`) is the steadiest choice: it cannot change in the middle of a run, and the tool refuses to go on if it does.
- An address (`"url"`) works for previews and live sites. Visitors only read from it: every form, message and analytics hit stops inside the browser. If a preview is closed, put its key into an environment variable and name it in `"headers"`, like `"x-preview-key": "$PREVIEW_KEY"`. Never write the key into the file.
- `"address"` is what visitors see in every variant. Use the same neutral address for all, without words like new, test or v2.
- `"baseline"` is the variant you have now. The others are compared with it.

## The target action

Write `"action"` as the visitor would say it, with the cost in it: "I subscribe: I agree to the price on the site and leave my details now". Without the cost everybody agrees.

`"want"` is the same thing as the end of the sentence "how likely is it that you will ...".

Add a decision of your own in `"decisions"` only if people can really do something else there, like choosing another service of the same site. `ask`, `later` and `leave` are always there.

`"reached"` tells the tool that the visitor did it and did not only promise: a form sent to a path (`submit`), a page opened (`path`) or another site opened (`outside`). Visitors who said yes and did not get through are a finding of their own.

## Forms

Nothing is ever sent. In `"replies"` write what your server would answer, so that the visitor sees the normal next step. Without it, a request gets `{"ok": true}` and an ordinary form gets a plain page that says it was accepted.

## Loading

Scripts, pictures and fonts from other hosts are cut off, apart from Google Fonts. The tool `check` lists them. Add to `"allow"` only what the page needs to look right. Leave analytics, chats and ad pixels out.

If a page waits for 3D or data, put a condition into `"ready"`, like `"document.body.classList.contains('ready')"`. For heavy 3D on a machine without a graphics card set `"motion": "stepped"`.

## Same conditions

- Run all variants in one go, on the same day. A countdown or a sale that ends in the middle spoils the comparison.
- Keep prices, offers and guarantees equal unless they are the question.
- Change one thing per variant when you can. If two things change, you will not know which one worked.

Finish with the tool `check`, and look at the pictures yourself.
