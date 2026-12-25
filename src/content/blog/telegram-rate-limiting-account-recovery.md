---
title: "Locked Out of Telegram by a Hacker"
description: "A phishing incident reveals how authentication rate limiting can leave a legitimate Telegram account owner locked out while an attacker remains inside."
pubDate: 2026-11-01
author: "Reverse team"
tags:
  - "telegram"
  - "account recovery"
  - "phishing"
---

A friend messaged me: follow a link and vote for a girl named Vika. Classic phishing — except the girl was someone he actually knew, so he clicked and granted access without a second thought.

When I reached him on another platform, it turned out he had been locked out of his Telegram account for days. Login codes simply weren't arriving. I tried logging in with his number from my own device and got the same error: verification code can't be sent, request limit exceeded.

## Security Working Against the Owner

The situation: an attacker sits inside the account with an active session, while the legitimate owner — who still controls the phone number — can't even receive a login code because of **rate limiting**.

Rate limiting itself is necessary; it protects against brute force and abuse. But if someone exhausts the authentication limits tied to a phone number, the result is absurd: the attacker keeps using the account, and the owner is locked out by a mechanism built to protect him.

Two things stood out:

- The restriction appeared tied to the **phone number**, not the device — my login attempt from a different device hit the same limit.
- Telegram offered **no alternative recovery path**. No fallback verification, nothing. Owning your SIM card doesn't guarantee you can get back in.

## The DoS Hypothesis

Now remove the account compromise entirely. If login attempts against your number can repeatedly trigger and maintain the rate limit, that's a potential **denial of service on authentication itself** — and the attacker only needs to know your phone number.

We don't know Telegram's internals; additional safeguards may prevent keeping the limit active indefinitely. It's a hypothesis, not a confirmed vulnerability. But combined with a real compromise, it becomes a retention tool: the attacker already has a session and never needs to re-authenticate, while every hour of lockout gives him more time to phish the victim's contacts.

## The Takeaway

A security mechanism shouldn't be judged only by how well it keeps attackers out — but also by what happens when the rightful owner needs to get back in. An authentication system must prevent unlimited code requests *and* ensure those restrictions can't be weaponized against the account owner.

Security isn't just keeping the wrong people out. It's making sure the right person can get back in.

## Update — December 8, 2026

Just over a month after this article was published, Telegram finally launched a dedicated [account recovery page](https://telegram.org/restore) for people who have lost access or suspect someone else is using their account. The page went live on December 7, and Pavel Durov [announced it on December 8](https://teletop.org/en/blog/telegram-account-recovery-restore-page). It gives affected users an official way to request help, though submitting a request does not guarantee recovery.
