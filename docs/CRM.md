# Enquiry list

`https://blisspointholidays.co.in/crm.html` is a private list of enquiries and past customers for the Blisspoint team. It is separate from `admin.html` and uses the same Supabase sign-in.

## First-time setup

1. In Supabase, open the Blisspoint project, then **SQL Editor** and **New query**.
2. Paste all of [`crm-setup.sql`](crm-setup.sql).
3. Replace `CHANGE-ME@example.com` with the email used to sign in to `admin.html`.
4. Press **Run**. The result should say "Enquiry list is ready". If the email has no confirmed account, the script stops and changes nothing.

To add a colleague, create their account under **Authentication > Users**, then run the script again with their email. The last lines of the script show how to remove someone.

## How access works

The page is public, but the data is not. The database gives enquiries only to accounts listed in `crm_team`. An account that can sign in but is not listed sees nothing. The website cannot read or change `crm_team`.

## The pages

- **Today**: follow-ups that are due, new leads not messaged yet, and the next confirmed trips.
- **Pipeline**: one column per stage. Drag a card, or open it and choose the stage.
- **Calendar**: follow-ups and travel dates by month. A follow-up can be dragged to another day. A travel date cannot, because it is agreed with the customer.
- **List**: every enquiry, with filters for replied, no reply and past customers.

Changes made by dragging, and the Replied button, can be undone from the bar at the bottom.

## Working through leads

1. **Paste in Justdial leads** reads names and mobile numbers from copied text, and skips numbers already in the list. The rest of the text is kept in the notes.
2. **Send WhatsApp messages** opens each chat with the message filled in, and a person presses Send. New leads can be messaged once this way.
3. Press **Replied** beside anyone who answers. They move to the Replied view and to today's follow-ups. Everyone else stays under No reply.

WhatsApp's [business policy](https://whatsappbusiness.com/policy) allows messages only to people who gave their number and agreed to be contacted, and requires you to stop when asked. So the first message answers the person's enquiry, and season offers go only to people with "Agreed to receive offers" ticked.

## Not built

- Sending without a person, and marking replies automatically. Both need Meta's WhatsApp Business Platform: a business account, message templates approved by Meta, and a charge per message. Its access token must never be put in this repository.
- Receiving Justdial leads automatically. Justdial can push leads to a web address, set up through the Justdial account manager.

## Files

| Path | Purpose |
| --- | --- |
| `crm.html`, `assets/css/crm.css`, `assets/js/crm.js` | The page. After changing the CSS or JavaScript, raise the `?v=` number in `crm.html`. |
| `assets/js/vendor/supabase-2.121.0.js` | Supabase's browser library, unmodified, from the npm package `@supabase/supabase-js` (MIT). Kept here so the page runs no code from another site. |
| `docs/crm-setup.sql` | Tables `crm_leads` and `crm_team`, and their access rules. |

The page is marked `noindex` and left out of `sitemap.xml`. Do not add it to `robots.txt`: that would stop search engines from reading the `noindex` mark, and would advertise the address.
