# Plumo Privacy Policy

> DRAFT, not published. Written from what the code does on 1 January 2027. Fill in every [bracket] and have
> someone who knows privacy law check it before using it. Update it whenever the app handles data differently.

Last updated: [date]

Plumo is made by [legal name or company], [address], [country]. Questions: [privacy email].

## In short
- Your planner lives on your phone. Your journal, gratitude, Don't forget list and year review are never sent to the coaches.
- Backups are locked on your phone before they leave it. We can't read them.
- No ads, no analytics, no selling of data.

## What we handle, and why
| What | Why | Where |
| --- | --- | --- |
| Name, email and password | Your account. The password is stored by our sign-in provider only in a scrambled (hashed) form. | Supabase, [region] |
| Email address | To send sign-up and password reset codes. | [email sender, region] |
| Your planner, including journal and any health numbers in it | Backup and using more than one phone. Encrypted on your phone with a key locked by your password and recovery code. | Supabase, [region] |
| Subscription status and purchase history | To unlock Premium. We never see your card. | Apple or Google, and RevenueCat |
| Coach messages and a short summary | Only after you allow it, once, before your first message. You can switch it off in Account. The summary holds your word of the year, goals, habits, daily targets and progress, energy, today's one thing and your weekly check-in. | Our server at [host, region], then OpenAI |
| A scrambled account number | Sent with coach messages, so misuse by one person doesn't block everyone. It doesn't contain your name or email. | OpenAI |
| IP address | To limit misuse of our server. Kept in memory for about an hour. | Our server; our hosts may also keep short-lived logs |

The legal reasons (GDPR) are: providing the service you asked for (account, backup, subscription, coaches), your
consent (health numbers), and our legitimate interest in keeping the service safe. [Check with a lawyer.]

## Apple Health and Health Connect
Only if you connect it, Plumo reads steps, water, exercise, sleep and mindful minutes to fill in your daily
targets. It never writes anything back. These numbers stay in your planner and its encrypted backup. Coaches see
steps, water, exercise, sleep and mindful minutes, typed in or read from Health, only if you switch that on. They are never used for advertising or sold.

## App lock
If you switch it on, your phone checks your face, fingerprint or passcode. Plumo only learns whether it worked, and
never receives or keeps that data.

## Home screen widget
The iPhone widget shows today's habits and Don't forget list from your phone. With names hidden it only shows a
number. Nothing is sent to us.

## Reminders
Reminders are scheduled on your phone. Nothing is sent to us.

## How long we keep it
Until you delete your account (Account → Delete account). That removes your account, your backup and the planner on
that phone (other phones remove it the next time Plumo opens there with a connection), and asks RevenueCat
to delete your purchase record. Apple and Google keep their own purchase records. We ask OpenAI not to store
coach conversations. It may keep them for up to 30 days to check for misuse, and says it doesn't train on them by
default. Our other providers' retention: [check each provider's current terms]. We keep only the random number of a
deleted account and when it was deleted, so your other phones know to remove the planner.

## Your rights
You can see and change your data in the app, save a copy (Account → Backup and sync → Save a backup file), and
delete it. You can also write to [privacy email], or complain to your data protection authority.

## Children
Plumo isn't meant for people under [16, or the age in your country].

## Transfers and changes
Some providers work outside your country. [Describe the safeguards, such as standard contractual clauses.]
If this policy changes in a way that matters, we'll say so in the app before it applies.
