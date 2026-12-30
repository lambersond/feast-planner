import Link from 'next/link'
import { POLICY_DATE } from './constants'
import { PRIVACY_CONTACT } from '@/constants'
import type { ReactNode } from 'react'

const LINK = 'text-primary underline-offset-2 hover:underline'

function Section({
  id,
  title,
  children,
}: Readonly<{ id: string; title: string; children: ReactNode }>) {
  return (
    <section aria-labelledby={id} className='flex flex-col gap-3'>
      <h2 id={id} className='text-xl font-bold text-text-primary'>
        {title}
      </h2>
      {children}
    </section>
  )
}

function List({ children }: Readonly<{ children: ReactNode }>) {
  return <ul className='flex list-disc flex-col gap-2 pl-5'>{children}</ul>
}

const Email = () => (
  <a href={`mailto:${PRIVACY_CONTACT}`} className={LINK}>
    {PRIVACY_CONTACT}
  </a>
)

/**
 * What Feast Planner and its extension keep about people, why, and who else
 * sees it. Keep it true to the code: a change to what's collected, kept or
 * shared needs a change here, and a new date.
 */
export function PrivacyPolicy() {
  return (
    <article className='flex w-full max-w-3xl flex-col gap-8 pt-8 leading-relaxed text-text-primary/85'>
      <header className='flex flex-col gap-2'>
        <h1 className='font-display text-3xl text-text-primary'>
          Privacy policy
        </h1>
        <p className='text-sm text-text-secondary'>{`Updated ${POLICY_DATE}`}</p>
      </header>

      <p>
        Feast Planner keeps your recipes, plans your meals and makes your
        shopping list. This page says what it keeps about you, why, and who else
        sees it. In short: it keeps what you put in, uses it only to run Feast
        Planner for you, and never sells it or shows you ads.
      </p>

      <Section id='what-it-keeps' title='What Feast Planner keeps'>
        <List>
          <li>
            <b>Your Google account basics.</b> When you sign in with Google,
            Feast Planner gets your name, email address, Google account ID and
            profile photo, and keeps them with when you last signed in.
          </li>
          <li>
            <b>What you add.</b> Your recipes, with their ingredients, steps,
            tags, times, servings, calories and links, whether each was imported
            from a site, who shared each one that’s a copy someone shared with
            you, and the photos you add to them; the recipes you save; drafts of
            recipes the extension added that are missing something; your meal
            plan and the meals you’ve cooked; your shopping list, with the
            things you add to it and what you’ve checked off; and your pantry:
            the names of the things you add, the day each was stored, the day it
            expires if someone sets one, the day someone last said they had
            each, and whether you always have it; and the swaps you keep for
            recipes: for an ingredient of a recipe, what you use instead.
          </li>
          <li>
            <b>The recipe pages you send with the extension or the bookmark:</b>{' '}
            the recipe read from each, and that you sent it, as{' '}
            <a href='#other-sites' className={LINK}>
              Reading recipes from other sites
            </a>{' '}
            says.
          </li>
          <li>
            <b>The links you make to share a copy of a recipe,</b> each with a
            copy of the recipe as it was then, as{' '}
            <a href='#sharing' className={LINK}>
              Sharing a copy of a recipe
            </a>{' '}
            says.
          </li>
          <li>
            <b>
              When AI read a page, photo or receipt, or gave swap ideas, for
              you,
            </b>{' '}
            to keep to the daily limits. These times are deleted within two
            days.
          </li>
          <li>
            <b>Swap ideas AI gave,</b> for 90 days, with a fingerprint of the
            recipe’s title and ingredients but not who asked, as{' '}
            <a href='#swap-ideas' className={LINK}>
              Swap ideas from AI
            </a>{' '}
            says.
          </li>
          <li>
            <b>When you added each photo, and its size,</b> to keep to the
            limits on photos. This is kept after the photo is deleted.
          </li>
          <li>
            <b>Your household,</b> if you make or join one: its name, who’s in
            it and who owns it, and the invitations it has sent, with the email
            address, who sent it and when; and its meal plan, the meals it’s
            cooked, its shopping list and its pantry, with the swaps it keeps.
          </li>
          <li>
            <b>Notices about your household’s meal plan,</b> when another member
            plans meals for it: for each, their first name, each dish’s name,
            day and meal, when, and whether you’ve seen it; and whether you’ve
            turned them off.
          </li>
          <li>
            <b>When you sent each invitation,</b> without the address, to keep
            to the limit on invitations a day. This is kept for a day, even
            after you leave the household or it’s deleted.
          </li>
          <li>
            <b>The devices you’ve turned notifications on for:</b> the address
            your browser’s push service gave each one for Feast Planner’s
            notifications, the keys to encrypt them with, and when you turned
            them on, or last opened the Account or Household page on it.
          </li>
          <li>
            <b>Your reminder of the day’s meals,</b> if you turn it on: that
            it’s on, the hour and time zone it comes at, the last day it was
            sent, or found nothing planned, and when you turned it on and last
            changed it.
          </li>
          <li>
            <b>Your support,</b> if you choose to support Feast Planner: your
            customer ID at Stripe, and the tier you support it at while you do.
            Stripe keeps your card and payments, not Feast Planner.
          </li>
        </List>
        <p>
          It’s used only to run Feast Planner for you: to show your recipes,
          plan your meals, make your shopping list, read recipes from the pages
          and photos you give it, read the receipts you add to your pantry, keep
          your household and what it shares, send the notifications you turn on,
          and take the payments you choose to make to support it.
        </p>
      </Section>

      <Section id='other-sites' title='Reading recipes from other sites'>
        <List>
          <li>
            When you import a link, Feast Planner’s server opens the page, and
            for a Pinterest pin, the recipe page the pin links to. The site sees
            Feast Planner asking for the page, not you.
          </li>
          <li>
            Feast Planner keeps the recipe it found there, without who asked, so
            anyone who imports the same page in the next 90 days gets it
            straight away.
          </li>
          <li>
            When you save a recipe with the extension or the bookmark, Feast
            Planner keeps the recipe it read from the page your browser sent
            too, and that you sent it, so you can import that page again
            straight away. The page itself isn’t kept. Someone else who imports
            the page in the next 90 days gets that recipe only when the page
            their own browser sends, or Feast Planner’s server opens for them,
            shows the same recipe, so a page changed to say something else can’t
            pass it on. They aren’t told who sent it.
          </li>
          <li>
            That you sent a page is kept with its recipe until a newer reading
            of the page takes its place, or your account is deleted.
          </li>
          <li>
            When a page doesn’t set out its recipe clearly, Feast Planner may
            send the page’s address and text to an AI model, through Vercel AI
            Gateway, to read the recipe. Nothing about you is sent with it.
          </li>
          <li>
            Recipe photos and your Google profile photo are loaded through Feast
            Planner’s server, so the sites they come from don’t see you looking
            at them.
          </li>
        </List>
      </Section>

      <Section id='photos' title='Reading recipes from photos'>
        <List>
          <li>
            When you add a recipe from a photo, such as of a cookbook page, your
            browser makes the photo smaller and sends it to Feast Planner’s
            server. The server sends it to an AI model, through Vercel AI
            Gateway, to read the recipe. Nothing about you is sent with it.
          </li>
          <li>
            Feast Planner doesn’t keep the photo, unless you choose it as the
            recipe’s photo. Reading it only fills in the recipe for you to
            check, and Feast Planner keeps the recipe once you save it.
          </li>
        </List>
      </Section>

      <Section id='receipts' title='Reading receipts'>
        <List>
          <li>
            When you add things to your pantry from a receipt, your browser
            makes the photo smaller and sends it to Feast Planner’s server. The
            server sends it to an AI model, through Vercel AI Gateway, to read
            the food on it.
          </li>
          <li>
            A receipt can show the store, the date and time, the last digits of
            a card, a loyalty number or a name. The AI model gets the whole
            photo, but is asked for the food names only. You can leave the top
            and bottom of the receipt out of the photo.
          </li>
          <li>
            Feast Planner asks Vercel to send receipt photos only to AI
            companies that have agreed not to train on them. How long the AI
            company keeps the photo is up to its own terms and privacy policy.
          </li>
          <li>
            Feast Planner doesn’t keep the photo. It asks the AI for food names
            only, drops anything that looks like a price, a long number or a web
            address, and adds to your pantry only the names you tick.
          </li>
        </List>
      </Section>

      <Section id='swap-ideas' title='Swap ideas from AI'>
        <List>
          <li>
            When you ask for swap ideas on a recipe, Feast Planner’s server
            sends the recipe’s title and up to 60 of its ingredient lines to an
            AI model, through Vercel AI Gateway. Nothing about you is sent with
            it.
          </li>
          <li>
            Feast Planner asks Vercel to send them only to AI companies that
            have agreed not to train on them. How long the AI company keeps them
            is up to its own terms and privacy policy.
          </li>
          <li>
            Feast Planner keeps the ideas for 90 days, so the next person who
            asks the same about a recipe with the same words gets them without
            asking AI again. They’re kept with a fingerprint of the recipe’s
            title and ingredients, which could tell which recipe they were for,
            but not with who asked.
          </li>
          <li>
            An idea you keep becomes one of your swaps. One a recipe’s maker
            adds becomes part of the recipe.
          </li>
        </List>
      </Section>

      <Section
        id='assistant'
        title='Writing recipes with your own AI assistant'
      >
        <List>
          <li>
            Feast Planner can give you a prompt to use with an AI assistant you
            choose, such as ChatGPT, Claude or Gemini. Feast Planner doesn’t
            send anything to that assistant or to any AI: you copy the prompt
            and paste the answer yourself, and what you tell the assistant is
            covered by that service’s own terms and privacy policy.
          </li>
          <li>
            The answer you paste is read in your browser and kept only if you
            save the recipe, like any recipe you add. An answer in the prompt’s
            format is labelled “ai drafted”, which you can remove.
          </li>
          <li>
            Links to chats with an assistant aren’t read: copy the answer
            instead.
          </li>
          <li>
            When you copy your pantry for your assistant, Feast Planner puts the
            names of the things in it, and the days any expire, on your
            clipboard. It doesn’t send them anywhere: they go only where you
            paste them.
          </li>
        </List>
      </Section>

      <Section id='your-photos' title='Photos you add to a recipe'>
        <List>
          <li>
            When you add a photo to a recipe, or choose one of the photos it was
            read from, your browser makes a smaller copy of it. It sends that to
            Feast Planner’s server to keep when you save the recipe, or straight
            away when you add it on the recipe’s own page. The server checks
            it’s a photo and makes a fresh copy without the details phones store
            with photos: where and when it was taken, and the phone that took
            it.
          </li>
          <li>
            The fresh copy is kept with Vercel Blob, Vercel’s file storage,
            until it’s removed or replaced, or the recipe is deleted. On a
            recipe made in a household, anyone in it can remove or replace the
            photo, whoever added it.
          </li>
          <li>
            A photo you add to another member’s recipe stays with that recipe,
            even after you leave the household.
          </li>
          <li>
            Each photo has a long, hard-to-guess address. Feast Planner shows it
            only with your recipe, and with the links you make to share a copy
            of it, but anyone who has the address can open it, even on a private
            recipe.
          </li>
          <li>
            If the photo is sent but isn’t added to the recipe, such as when the
            recipe isn’t saved, the photo is deleted within two days.
          </li>
        </List>
      </Section>

      <Section id='extension' title='The extension and the bookmark'>
        <p>
          The Save to Feast Planner extension for Chrome, and the Save to Feast
          Planner bookmark, save the recipe on the page you’re looking at. They
          do nothing until you click them.
        </p>
        <List>
          <li>
            When you click, they read the page you’re on: its address and title,
            what it tells search engines and social sites about itself (such as
            its description and photo), its recipe markup, and the text of its
            main part, or of the whole page when it has no main part. Nothing
            else: not your other tabs, your history, or what you’ve typed into
            forms.
          </li>
          <li>
            The extension sends that page to Feast Planner’s server, which reads
            the recipe and saves it to your recipes, privately. When the recipe
            is missing something, such as its steps, it’s kept as a draft in My
            recipes for you to finish or discard. When there’s no recipe on the
            page, nothing is kept. Feast Planner keeps up to 50 drafts, dropping
            the oldest first.
          </li>
          <li>
            The bookmark, and the extension’s right-click item in Chrome before
            version 127, open Feast Planner in a new tab with that page in the
            part of the address after the #, which browsers don’t send to
            servers. Feast Planner keeps it in that tab until the recipe’s been
            read, and sends it to its server to read the recipe, for you to
            check and save.
          </li>
          <li>
            What they send is used only to read that recipe. The page isn’t
            kept, but the recipe read from it is, with who sent it, for you and
            for others whose own page shows the same recipe, as{' '}
            <a href='#other-sites' className={LINK}>
              Reading recipes from other sites
            </a>{' '}
            says. It’s never sold, or used for anything else.
          </li>
          <li>
            The extension asks Chrome to read the page you’re on when you click
            it, to add its item to the right-click menu, and to reach Feast
            Planner’s own site: to send it the page, signed in as you, and to
            tell its pages it’s installed. It keeps nothing itself.
          </li>
        </List>
        <p>
          The extension’s use of the information it receives follows the{' '}
          <a
            href='https://developer.chrome.com/docs/webstore/program-policies/policies'
            className={LINK}
          >
            Chrome Web Store User Data Policy
          </a>
          , including its Limited Use requirements.
        </p>
      </Section>

      <Section id='public-recipes' title='Public recipes'>
        <p>
          Only you, and the people in your household, see your recipes unless
          you make them public. You can make up to three public: anyone with the
          link can see them, including people who aren’t signed in, and search
          engines may list them. Your name and email address aren’t shown with
          them. Their photos are public too: they can appear in image search,
          and apps that show a preview when the link is shared keep a copy.
        </p>
        <p>
          Recipes imported from a site stay private, so nobody can pass a site’s
          recipe off as their own. A recipe saved with a link to the page it
          came from is marked as imported, and stays marked if the link is
          removed.
        </p>
        <p>
          Copies of recipes someone shared with you stay private too, as the
          recipe is theirs to make public, not yours.
        </p>
        <p>
          Anyone who saved one of your public recipes can share a copy of it
          with a link, as{' '}
          <a href='#sharing' className={LINK}>
            Sharing a copy of a recipe
          </a>{' '}
          says. Their link gives the recipe as it was when they made it, with
          its photo while it’s kept, for up to 30 days, even if you make the
          recipe private or delete it, and copies people added from it stay
          theirs.
        </p>
      </Section>

      <Section id='sharing' title='Sharing a copy of a recipe'>
        <List>
          <li>
            You can share a copy of a recipe you made, private or public, or of
            a public recipe you saved, with a link you send however you like.
            Feast Planner doesn’t send it or tell anyone about it.
          </li>
          <li>
            When you make the link, Feast Planner keeps a copy of the recipe as
            it is then: its title, description, times, servings, calories, tags,
            ingredients, steps, where it’s from and its photo’s address. The
            swaps you keep aren’t in it. Changing or deleting the recipe
            afterwards doesn’t change what the link gives, so stop sharing first
            if you’d rather it didn’t.
          </li>
          <li>
            Anyone who has the link can see that copy of the recipe and your
            first name, even when they aren’t signed in, and apps you send it
            with may show its name. Anyone signed in who opens it can add a copy
            to their own recipes. Feast Planner doesn’t tell you who opened it
            or added it.
          </li>
          <li>
            A copy someone adds is their own private recipe, saying you shared
            it, by your first name, and whether it was imported from a site. It
            can’t be made public. A photo added to your recipe is copied for
            them, unless it’s been deleted since, and counts toward their
            photos; another site’s photo stays a link to that site. They can
            change or delete their copy like any recipe of theirs, and it stays
            theirs once the link stops working.
          </li>
          <li>
            The link works for 30 days, or until you stop sharing it, which
            turns it off straight away, from the recipe’s Share button or from
            the link’s own page. Pressing Share again shows the same link until
            then. You can make up to 20 links a day.
          </li>
          <li>
            Feast Planner doesn’t keep the link itself, only a fingerprint of it
            to find it by, and what it needs to show it to you again. A link
            that’s stopped or has run out is deleted, with its copy of the
            recipe, within three days.
          </li>
        </List>
      </Section>

      <Section id='households' title='Households'>
        <List>
          <li>
            The people in a household see each other’s names and profile photos,
            who owns it, and the email addresses it has invited, with who
            invited them.
          </li>
          <li>
            They see each other’s recipes, private ones included, and the public
            recipes each of them has saved, and can plan meals with them. Each
            one says whose it is, by their first name.
          </li>
          <li>
            Anyone in the household can change a recipe one of them made, and
            its photo. Only whoever made it can delete it, or make it public or
            private. A public recipe a member saved from someone outside the
            household stays that person’s to change.
          </li>
          <li>
            The household has a meal plan, cooked meals and shopping list of its
            own, which everyone in it sees and changes. Your own meal plan,
            cooked meals and shopping list stay yours: nobody else sees them.
          </li>
          <li>
            While you’re in a household, its pantry is the one you use. When you
            make a household, or join one whose pantry is empty, your pantry
            moves into it and stays with the household if you leave. Otherwise
            your own pantry is kept, and used again if you leave. When you make
            a household, or join one that keeps no swaps yet, the swaps you keep
            for recipes move into it and stay with the household if you leave.
            Otherwise yours are kept, and used again if you leave. Nobody
            outside the household sees them, not even a recipe’s maker.
          </li>
          <li>
            When you leave a household, or are taken out of it, your recipes go
            with you. The household stops seeing them, and upcoming meals made
            with them come off its plan, while the meals it’s cooked with them
            stay in its history, by name. In the same way, you stop seeing the
            household’s recipes, and upcoming meals made with them come off your
            own plan. Changes made to a recipe while you were in the household
            stay with it, whoever made them.
          </li>
          <li>
            When someone in the household plans meals for it, everyone else in
            it is told who planned, by their first name, and what: in Feast
            Planner’s bell, with each dish’s name, day and meal, and on the
            devices they turned notifications on for, as Notifications below
            says. Whoever planned isn’t told, and planning meals of your own
            tells nobody. Each person can turn this off for themselves on the
            Household page.
          </li>
          <li>
            Nobody outside a household sees it. It isn’t on any public page or
            recipe, or shown to anyone else, except that someone invited sees
            who invited them and the household’s name, when it has one, once
            they sign in with that address.
          </li>
          <li>
            Feast Planner doesn’t email anyone, so tell the people you invite
            yourself. It doesn’t tell the household whether an address has a
            Feast Planner account, or whether the person is already in another
            household: an invitation looks the same either way. Declining one
            tells nobody.
          </li>
          <li>
            An invitation is deleted when it’s accepted or cancelled, or 14 days
            after it was last sent. Declining one hides it from you straight
            away, but it’s kept until then, so the household sees it just as it
            would if the address had no account.
          </li>
        </List>
      </Section>

      <Section id='notifications' title='Notifications'>
        <List>
          <li>
            Feast Planner sends notifications only to a device you turn them on
            for, on the{' '}
            <Link href='/account?open=device' className={LINK}>
              Account
            </Link>{' '}
            or{' '}
            <Link href='/household' className={LINK}>
              Household
            </Link>{' '}
            page, and only to that device. Your browser shows them with Feast
            Planner’s service worker, which{' '}
            <a href='#browser' className={LINK}>
              Cookies and your browser
            </a>{' '}
            says more about.
          </li>
          <li>
            They say who invited you to a household, by their first name, and
            the household’s name, or who joined yours. They never include an
            email address.
          </li>
          <li>
            When someone in your household plans meals for it, they say what the
            bell does: who planned, by their first name, and, for one dish, its
            name, meal and day, or for more, how many, and the meal, day or days
            they’re for, encrypted as the others are. Turning these off on the
            Household page stops them for you, along with new notices about
            plans in the bell.
          </li>
          <li>
            If you turn on the reminder of today’s meals on the Account page,
            once a day, at the hour you choose in your time zone, they say the
            meals planned for that day on your own plan and your household’s, by
            each dish’s name and meal, such as “Dinner: Chili with Rice”,
            encrypted as the others are. They come only on days with meals
            planned by then, and once at most, unless you turn the reminder off
            and back on that day for a later hour. Turning the reminder off on
            the Account page stops them, and deletes what’s kept about it.
          </li>
          <li>
            Your browser’s push service delivers them: Google’s for Chrome and
            on Android phones, Apple’s for Safari and on iPhones and iPads,
            Mozilla’s for Firefox, and Microsoft’s for Edge on a computer. What
            they say is encrypted so the push service can’t read it.
          </li>
          <li>
            Turning them off, or signing out, stops them for that device, and
            tells Feast Planner to forget it. Feast Planner keeps up to 10 of
            your devices, forgetting first the one you turned them on for, or
            last opened the Account or Household page on, longest ago, and
            forgets one its push service says is gone.
          </li>
        </List>
      </Section>

      <Section id='voice' title='Adding things by voice'>
        <List>
          <li>
            The microphone buttons beside “Add to the list” on your shopping
            list and “Add what you have” in your pantry use your browser’s own
            speech recognition. Each listens only after you tap it, and stops
            when you tap it again, stop talking, or leave the page.
          </li>
          <li>
            Your browser can send what you say to a speech service to turn it
            into text: Google’s in Chrome and on Android phones, Apple’s on
            iPhones and in Safari, and Microsoft’s in Edge on a computer. Feast
            Planner gets only the text, as if you’d typed it, and never hears
            your voice.
          </li>
          <li>
            Your phone keyboard’s dictation works the same way, under your
            phone’s settings.
          </li>
        </List>
      </Section>

      <Section id='browser' title='Cookies and your browser'>
        <p>
          A cookie keeps you signed in. Feast Planner has no advertising or
          tracking cookies, and no analytics. Your browser also remembers a few
          choices for you, such as your meal planner settings, how your shopping
          list is grouped, whether you’re looking at your household’s plan or
          your own, and which way to cook a recipe that gives more than one;
          these stay in your browser.
        </p>
        <p>
          Opening Feast Planner adds a small script to your browser, Feast
          Planner’s service worker. It shows the notifications you turn on, and
          keeps Feast Planner’s own code, the same for everyone, so it opens
          without a connection. It sends nothing of its own, except the changes
          to your shopping list made offline, once you’re connected again, even
          with Feast Planner closed where your browser allows it, and, on a
          device you’ve turned notifications on for, the new address your
          browser’s push service gives it, so they keep coming.
        </p>
        <p>
          So you can use Feast Planner offline, it also keeps copies of what you
          see on your device: your account’s details, such as your name and
          email address, your recipes, your meal plan, your shopping list, your
          pantry and the swaps you keep, your household’s details and the photos
          you’ve seen, and the recipes planned for the week ahead, with their
          photos, even those you haven’t opened. Changes to your shopping list
          made offline are kept there too, until they’re sent. They stay on that
          device. Signing out deletes them, and someone else who signs in on the
          device never sees them, as they’re deleted first.
        </p>
        <p>
          Installing Feast Planner as an app is done by your browser, and sends
          Feast Planner nothing.
        </p>
      </Section>

      <Section id='who-else' title='Who else handles it'>
        <List>
          <li>
            <b>Google</b>, to sign you in. Feast Planner’s use of information
            received from Google follows the{' '}
            <a
              href='https://developers.google.com/terms/api-services-user-data-policy'
              className={LINK}
            >
              Google API Services User Data Policy
            </a>
            , including its Limited Use requirements.
          </li>
          <li>
            <b>Vercel</b>, which hosts Feast Planner and keeps the photos you
            add to recipes, and the service that stores its database.
          </li>
          <li>
            <b>AI models</b>, through Vercel AI Gateway, which get a page’s
            address and text, a recipe’s title and ingredients when you ask for
            swap ideas, or the photos of recipes and receipts you add, as above.
          </li>
          <li>
            <b>The sites you import from</b>, which see Feast Planner’s server
            asking for their pages.
          </li>
          <li>
            <b>Your browser’s speech service</b>, such as Google’s, Apple’s or
            Microsoft’s, which gets what you say when you use the microphone, as
            above.
          </li>
          <li>
            <b>Your browser’s push service</b>, such as Google’s, Apple’s,
            Mozilla’s or Microsoft’s, which delivers the notifications you turn
            on without being able to read them, as above.
          </li>
          <li>
            <b>Stripe</b>, which takes the payments you choose to make to
            support Feast Planner. It gets your name and email address from
            Feast Planner, and your payment details from you, and keeps them
            under its own{' '}
            <a href='https://stripe.com/privacy' className={LINK}>
              privacy policy
            </a>
            .
          </li>
        </List>
        <p>
          No one else. Feast Planner doesn’t sell your data or share it for
          advertising.
        </p>
      </Section>

      <Section id='deleting' title='Keeping and deleting'>
        <p>
          What you add is kept until you delete it. You can delete your recipes,
          drafts and planned meals at any time; deleting a recipe deletes its
          ingredients and steps, and takes it off every plan it’s on, your
          household’s included. Things you add to your shopping list are kept
          until you remove them, or, once checked off, until your next shop.
          Things in your pantry, and the swaps you keep, are kept until you or
          someone in your household takes them out. A swap is deleted with its
          recipe. The times AI read something or gave swap ideas for you are
          deleted within two days. Swap ideas AI gave are deleted within 91 days
          of when it gave them. Removing or replacing a recipe’s photo, or
          deleting the recipe, deletes the photo within two days, and usually
          straight away. To delete your account and everything in it, including
          your photos, email <Email />.
        </p>
        <p>
          Notices about your household’s meal plan are kept for you: your newest
          30, for 14 days after dishes were last added to each. Older ones
          aren’t shown, and are deleted the next time Feast Planner reads or
          writes your notices, as when you next open it. Leaving the household
          deletes your notices about it; the others keep theirs about meals you
          planned, with your first name.
        </p>
        <p>
          Leaving a household takes you out of it, and its owner can take anyone
          else out. When the last person leaves, the household is deleted, with
          its invitations, meal plan, cooked meals and shopping list. A
          household’s pantry and swaps are deleted with the household.
        </p>
        <p>
          The links you make to share a copy of a recipe are deleted, with the
          copies of recipes they keep, within three days of stopping or running
          out, and with your account. Copies people added from them stay theirs
          until they delete them.
        </p>
        <p>
          Your reminder of the day’s meals is kept while it’s on. Turning it off
          deletes it, as does deleting your account.
        </p>
        {/* Accounts are deleted by hand: delete the person's customer in
            Stripe's Dashboard first, which cancels their subscriptions */}
        <p>
          Your tier is kept while you support Feast Planner, and your customer
          ID at Stripe until your account is deleted. Deleting your account
          cancels your support and deletes your customer at Stripe, which keeps
          records of your past payments as the law requires.
        </p>
        <p>
          To report a public recipe, email <Email />.
        </p>
      </Section>

      <Section id='children' title='Children'>
        <p>Feast Planner isn’t meant for children under 13.</p>
      </Section>

      <Section id='changes' title='Changes'>
        <p>
          If what Feast Planner keeps or shares changes, this page will say so,
          with a new date at the top.
        </p>
        <p>
          On October 23, 2026, Feast Picker was renamed Feast Planner and moved
          to{' '}
          <a href='https://www.feastplanner.app' className={LINK}>
            www.feastplanner.app
          </a>
          . The new name and address change nothing about what it keeps or
          shares.
        </p>
        <p>
          On October 23, 2026, this page began to cover the things you add to
          your shopping list yourself, and adding them by voice.
        </p>
        <p>
          On October 24, 2026, this page began to cover households, and the
          notifications Feast Planner can send to your devices.
        </p>
        <p>
          On October 25, 2026, households began to share their members’ recipes,
          and to have a meal plan, cooked meals and shopping list of their own.
        </p>
        <p>
          On October 26, 2026, Feast Planner began to tell a household’s members
          when one of them plans meals for it, in the bell and on their devices,
          and to keep those notices.
        </p>
        <p>
          On October 26, 2026, Feast Planner’s service worker began to be added
          for everyone who opens Feast Planner, keeping a page to show when
          you’re offline, and this page began to cover installing Feast Planner
          as an app.
        </p>
        <p>
          On October 31, 2026, your browser began to remember which way you
          chose to cook a recipe that gives more than one, such as in an Instant
          Pot or on the stovetop.
        </p>
        <p>
          On November 1, 2026, Feast Planner began to keep the recipes it reads
          from the pages the extension and the bookmark send, with who sent
          them, for them to import again and for others whose own page shows the
          same recipe.
        </p>
        <p>
          On November 1, 2026, the people in a household began to be able to
          change each other’s recipes and their photos, and recipes imported
          from a site began to stay private: those that were public became
          private.
        </p>
        <p>
          On November 1, 2026, you began to be able to share a copy of a recipe
          with a link, which keeps a copy of the recipe for anyone signed in who
          opens it to add to their own recipes, privately. Anyone who saved a
          public recipe can share it too.
        </p>
        <p>
          On November 11, 2026, Feast Planner began to offer a daily reminder of
          the day’s meals, which keeps the hour and time zone it comes at, the
          last day it was sent, and when it was turned on and last changed.
        </p>
        <p>
          On November 19, 2026, Feast Planner’s service worker began to keep
          copies of what you see on your device, so you can use Feast Planner
          offline, until you sign out, and to send the changes to your shopping
          list made offline once you’re connected again.
        </p>
        <p>
          On December 16, 2026, this page began to cover writing recipes with
          your own AI assistant.
        </p>
        <p>
          On December 26, 2026, Feast Planner began to keep a pantry for you, or
          for your household while you’re in one: the names of the things you
          have at home, and the day someone last said they had each.
        </p>
        <p>
          On December 26, 2026, Feast Planner began to keep whether you always
          have each thing in your pantry.
        </p>
        <p>
          On December 26, 2026, Feast Planner began to send the receipt photos
          you add to an AI model, through Vercel AI Gateway, to read the food on
          them. It doesn’t keep the photos.
        </p>
        <p>
          On December 26, 2026, Feast Planner began to take the payments you
          choose to make to support it, through Stripe, and to keep your
          customer ID at Stripe and the tier you support it at.
        </p>
        <p>
          On December 26, 2026, Feast Planner began to keep the day each thing
          in your pantry was stored, and the day it expires if someone sets one.
        </p>
        <p>
          On December 26, 2026, this page began to cover adding things to your
          pantry by voice.
        </p>
        <p>
          On December 29, 2026, Feast Planner began to label a pasted answer “ai
          drafted” only when it’s in the prompt’s format.
        </p>
        <p>
          On December 29, 2026, this page began to cover copying your pantry for
          your own AI assistant.
        </p>
        <p>
          On December 29, 2026, this page began to cover the swaps you keep for
          recipes.
        </p>
        <p>
          On December 30, 2026, Feast Planner began to send a recipe’s title and
          ingredients to an AI model, through Vercel AI Gateway, when you ask
          for swap ideas, and to keep the ideas for 90 days.
        </p>
      </Section>

      <Section id='contact' title='Questions'>
        <p>
          Email <Email /> about anything on this page. You can also{' '}
          <Link href='/' className={LINK}>
            go back to Feast Planner
          </Link>
          .
        </p>
      </Section>
    </article>
  )
}
