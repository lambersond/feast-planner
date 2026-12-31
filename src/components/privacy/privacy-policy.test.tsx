import { render, screen, within } from '@testing-library/react'
import { POLICY_DATE } from './constants'
import { PrivacyPolicy } from './privacy-policy'
import { PRIVACY_CONTACT } from '@/constants'

const section = (name: string) => within(screen.getByRole('region', { name }))

describe('components/privacy', () => {
  it('says what Feast Planner keeps, with the date it changed', () => {
    render(<PrivacyPolicy />)

    expect(
      screen.getByRole('heading', { name: 'Privacy policy', level: 1 }),
    ).toBeInTheDocument()
    expect(screen.getByText(/^Updated \w+ \d+, \d{4}$/)).toBeInTheDocument()
    expect(
      screen.getAllByRole('heading', { level: 2 }).map(({ id }) => id),
    ).toEqual([
      'what-it-keeps',
      'other-sites',
      'photos',
      'receipts',
      'swap-ideas',
      'assistant',
      'your-photos',
      'extension',
      'public-recipes',
      'sharing',
      'households',
      'notifications',
      'voice',
      'browser',
      'who-else',
      'deleting',
      'children',
      'changes',
      'contact',
    ])
  })

  it('says what the extension reads, and follows the store’s rules', () => {
    render(<PrivacyPolicy />)

    const extension = section('The extension and the bookmark')
    expect(
      extension.getByText(/They do nothing until you click them/),
    ).toBeInTheDocument()
    expect(
      extension.getByRole('link', {
        name: 'Chrome Web Store User Data Policy',
      }),
    ).toHaveAttribute('href', expect.stringMatching(/^https:\/\//))
    expect(extension.getByText(/Limited Use requirements/)).toBeInTheDocument()
    expect(
      section('Who else handles it').getByRole('link', {
        name: 'Google API Services User Data Policy',
      }),
    ).toBeInTheDocument()
  })

  it('says where the photos people add are kept, and who can open them', () => {
    render(<PrivacyPolicy />)

    expect(
      section('What Feast Planner keeps').getByText(
        /the photos you add to them/,
      ),
    ).toBeInTheDocument()
    const photos = section('Photos you add to a recipe')
    expect(
      photos.getByText(/without the details phones store/),
    ).toBeInTheDocument()
    expect(
      photos.getByText(
        /straight away when you add it on the recipe’s own page/,
      ),
    ).toBeInTheDocument()
    expect(photos.getByText(/kept with Vercel Blob/)).toBeInTheDocument()
    expect(
      photos.getByText(/anyone who has the address can open it/),
    ).toBeInTheDocument()
    expect(
      photos.getByText(/the recipe isn’t saved, the photo is deleted/),
    ).toBeInTheDocument()
    expect(
      section('Public recipes').getByText(/Their photos are public too/),
    ).toBeInTheDocument()
    expect(
      section('Who else handles it').getByText(/keeps the photos you add/),
    ).toBeInTheDocument()
    expect(
      section('Keeping and deleting').getByText(
        /deleting the recipe, deletes the photo/,
      ),
    ).toBeInTheDocument()
  })

  it('says a photo read is kept only when it’s chosen as the recipe’s photo', () => {
    render(<PrivacyPolicy />)

    const reading = section('Reading recipes from photos')
    expect(
      reading.getByText(
        /doesn’t keep the photo, unless you choose it as the recipe’s photo/,
      ),
    ).toBeInTheDocument()
    expect(
      section('Photos you add to a recipe').getByText(
        /or choose one of the photos it was read from/,
      ),
    ).toBeInTheDocument()
  })

  it('says Feast Picker became Feast Planner, keeping and sharing nothing new', () => {
    render(<PrivacyPolicy />)

    const changes = section('Changes')
    expect(
      changes.getByText(/Feast Picker was renamed Feast Planner/),
    ).toBeInTheDocument()
    expect(
      changes.getByRole('link', { name: 'www.feastplanner.app' }),
    ).toHaveAttribute('href', 'https://www.feastplanner.app')
    expect(
      changes.getByText(/change nothing about what it keeps or shares/),
    ).toBeInTheDocument()
  })

  it('says the shopping list keeps what people add, until they remove it or shop', () => {
    render(<PrivacyPolicy />)

    expect(
      section('What Feast Planner keeps').getByText(
        /shopping list, with the things you add to it and what you’ve checked/,
      ),
    ).toBeInTheDocument()
    expect(
      section('Keeping and deleting').getByText(
        /kept until you remove them, or, once checked off, until your next shop/,
      ),
    ).toBeInTheDocument()
  })

  it('says dictation is the browser’s, which hears the voice, not Feast Planner', () => {
    render(<PrivacyPolicy />)

    const voice = section('Adding things by voice')
    expect(
      voice.getByText(/use your browser’s own speech recognition/),
    ).toBeInTheDocument()
    // By the speech service the browser uses, which on a phone is the
    // phone's, whoever made the browser
    const service = voice.getByText(/send what you say to a speech service/)
    expect(service).toHaveTextContent(
      /Google’s in Chrome and on Android phones/,
    )
    expect(service).toHaveTextContent(/Apple’s on iPhones and in Safari/)
    expect(service).toHaveTextContent(/Microsoft’s in Edge on a computer/)
    expect(
      voice.getByText(/stops when you tap it again, stop talking, or leave/),
    ).toBeInTheDocument()
    expect(
      voice.getByText(
        /Feast Planner gets only the text, as if you’d typed it, and never hears your voice/,
      ),
    ).toBeInTheDocument()
    expect(
      voice.getByText(/phone keyboard’s dictation works the same way/),
    ).toBeInTheDocument()
    expect(
      section('Who else handles it').getByText(
        /gets what you say when you use the microphone/,
      ),
    ).toHaveTextContent(/^Your browser’s speech service/)
  })

  it('says when it began to cover what people add to the list, and by voice', () => {
    render(<PrivacyPolicy />)

    expect(
      section('Changes').getByText(
        /began to cover the things you add to your shopping list yourself/,
      ),
    ).toHaveTextContent(/^On \w+ \d+, \d{4}, .+, and adding them by voice.$/)
  })

  it('says what it keeps about households, and the devices it notifies', () => {
    render(<PrivacyPolicy />)

    const keeps = section('What Feast Planner keeps')
    expect(keeps.getByText(/^Your household,/).closest('li')).toHaveTextContent(
      'its name, who’s in it and who owns it, and the invitations it has sent, with the email address, who sent it and when; and its meal plan, the meals it’s cooked, its shopping list and its pantry, with the swaps it keeps.',
    )
    expect(
      keeps.getByText(/^When you sent each invitation,/).closest('li'),
    ).toHaveTextContent(
      'without the address, to keep to the limit on invitations a day. This is kept for a day, even after you leave the household or it’s deleted.',
    )
    // Saved again each time the Account or Household page is opened on it
    expect(
      keeps
        .getByText(/^The devices you’ve turned notifications on for/)
        .closest('li'),
    ).toHaveTextContent(
      /and when you turned them on, or last opened the Account or Household page on it\.$/,
    )
  })

  it('says only its members see a household, and the little someone invited sees', () => {
    render(<PrivacyPolicy />)

    const households = section('Households')
    expect(
      households.getByText(/see each other’s names and profile photos/),
    ).toHaveTextContent(
      'who owns it, and the email addresses it has invited, with who invited them',
    )
    expect(
      households.getByText(/Nobody outside a household sees it/),
    ).toHaveTextContent(
      /except that someone invited sees who invited them and the household’s name/,
    )
    expect(
      households.getByText(/Feast Planner doesn’t email anyone/),
    ).toHaveTextContent(
      /doesn’t tell the household whether an address has a Feast Planner account/,
    )
    // Kept once it's declined, so the household can't tell an account
    // declined it
    expect(
      households.getByText(
        /deleted when it’s accepted or cancelled, or 14 days after it was last sent/,
      ),
    ).toHaveTextContent(
      'Declining one hides it from you straight away, but it’s kept until then, so the household sees it just as it would if the address had no account.',
    )
    expect(
      households.getByText(/Feast Planner doesn’t email anyone/),
    ).toHaveTextContent(/Declining one tells nobody\.$/)
  })

  it('says notifications go only where they’re turned on, through the browser’s push service', () => {
    render(<PrivacyPolicy />)

    const notifications = section('Notifications')
    expect(
      notifications.getByText(/only to a device you turn them on for/),
    ).toBeInTheDocument()
    expect(
      notifications.getByRole('link', { name: 'Household' }),
    ).toHaveAttribute('href', '/household')
    const service = notifications.getByText(/push service delivers them/)
    expect(service).toHaveTextContent(/Google’s for Chrome and on Android/)
    expect(service).toHaveTextContent(/Apple’s for Safari and on iPhones/)
    expect(service).toHaveTextContent(/Mozilla’s for Firefox/)
    expect(service).toHaveTextContent(/Microsoft’s for Edge/)
    expect(service).toHaveTextContent(
      /encrypted so the push service can’t read it/,
    )
    expect(
      notifications.getByText(/who invited you to a household/),
    ).toHaveTextContent(
      /or who joined yours. They never include an email address/,
    )
    expect(
      notifications.getByText(/Turning them off, or signing out, stops them/),
    ).toHaveTextContent(
      'keeps up to 10 of your devices, forgetting first the one you turned them on for, or last opened the Account or Household page on, longest ago',
    )
    expect(
      section('Who else handles it').getByText(
        /delivers the notifications you turn on/,
      ),
    ).toHaveTextContent(/^Your browser’s push service/)
  })

  it('says leaving takes you out of a household, and the last to leave deletes it with its plan and list', () => {
    render(<PrivacyPolicy />)

    expect(
      section('Keeping and deleting').getByText(/Leaving a household/),
    ).toHaveTextContent(
      'When the last person leaves, the household is deleted, with its invitations, meal plan, cooked meals and shopping list.',
    )
  })

  it('says when it began to cover households and notifications', () => {
    render(<PrivacyPolicy />)

    expect(
      section('Changes').getByText(/began to cover households/),
    ).toHaveTextContent(
      'On October 24, 2026, this page began to cover households, and the notifications Feast Planner can send to your devices.',
    )
  })

  it('says members see each other’s recipes, private ones too, and change those they made, which only who made one deletes', () => {
    render(<PrivacyPolicy />)

    const households = section('Households')
    // Being in one used to share nothing but who's in it
    expect(
      households.queryByText(/that’s all being in one shares/),
    ).not.toBeInTheDocument()
    expect(households.getByText(/see each other’s recipes/)).toHaveTextContent(
      'They see each other’s recipes, private ones included, and the public recipes each of them has saved, and can plan meals with them. Each one says whose it is, by their first name.',
    )
    expect(
      households.getByText(/can change a recipe one of them made/),
    ).toHaveTextContent(
      'Anyone in the household can change a recipe one of them made, and its photo. Only whoever made it can delete it, or make it public or private. A public recipe a member saved from someone outside the household stays that person’s to change.',
    )
    expect(households.getByText(/your recipes go with you/)).toHaveTextContent(
      /Changes made to a recipe while you were in the household stay with it, whoever made them\.$/,
    )
    const photos = section('Photos you add to a recipe')
    expect(
      photos.getByText(/anyone in it can remove or replace the photo/),
    ).toBeInTheDocument()
    expect(
      photos.getByText(/stays with that recipe, even after you leave/),
    ).toBeInTheDocument()
    expect(
      section('Public recipes').getByText(
        /Only you, and the people in your household, see your recipes unless you make them public/,
      ),
    ).toBeInTheDocument()
  })

  it('says recipes imported from a site stay private, marked as they’re saved', () => {
    render(<PrivacyPolicy />)

    expect(
      section('Public recipes').getByText(/Recipes imported from a site/),
    ).toHaveTextContent(
      'Recipes imported from a site stay private, so nobody can pass a site’s recipe off as their own. A recipe saved with a link to the page it came from is marked as imported, and stays marked if the link is removed.',
    )
    expect(
      section('What Feast Planner keeps').getByText(
        /whether each was imported from a site/,
      ),
    ).toBeInTheDocument()
    expect(
      section('Changes').getByText(/change each other’s recipes/),
    ).toHaveTextContent(
      'On November 1, 2026, the people in a household began to be able to change each other’s recipes and their photos, and recipes imported from a site began to stay private: those that were public became private.',
    )
  })

  it('says a household has its own plan, cooked meals and list, and each person keeps theirs', () => {
    render(<PrivacyPolicy />)

    expect(
      section('Households').getByText(/has a meal plan, cooked meals/),
    ).toHaveTextContent(
      'The household has a meal plan, cooked meals and shopping list of its own, which everyone in it sees and changes. Your own meal plan, cooked meals and shopping list stay yours: nobody else sees them.',
    )
    // Which of them this browser shows is a choice it remembers
    expect(
      section('Cookies and your browser').getByText(
        /whether you’re looking at your household’s plan or your own,/,
      ),
    ).toBeInTheDocument()
    expect(
      section('Keeping and deleting').getByText(/deleting a recipe/),
    ).toHaveTextContent(
      /takes it off every plan it’s on, your household’s included/,
    )
  })

  it('says leaving takes your recipes and their upcoming meals, keeping what was cooked by name', () => {
    render(<PrivacyPolicy />)

    expect(
      section('Households').getByText(/your recipes go with you/),
    ).toHaveTextContent(
      'When you leave a household, or are taken out of it, your recipes go with you. The household stops seeing them, and upcoming meals made with them come off its plan, while the meals it’s cooked with them stay in its history, by name. In the same way, you stop seeing the household’s recipes, and upcoming meals made with them come off your own plan.',
    )
  })

  it('says when households began to share recipes, a plan and a list', () => {
    render(<PrivacyPolicy />)

    expect(
      section('Changes').getByText(/households began to share/),
    ).toHaveTextContent(
      'On October 25, 2026, households began to share their members’ recipes, and to have a meal plan, cooked meals and shopping list of their own.',
    )
  })

  it('says the service worker is added for everyone, keeping the app’s code, and what it sends of its own', () => {
    render(<PrivacyPolicy />)

    const notifications = section('Notifications')
    // It used to be added only once notifications were turned on
    expect(
      notifications.queryByText(/Turning them on adds a small script/),
    ).not.toBeInTheDocument()
    expect(
      notifications.getByText(/Your browser shows them with Feast Planner’s/),
    ).toHaveTextContent(
      'Your browser shows them with Feast Planner’s service worker, which Cookies and your browser says more about.',
    )
    expect(
      notifications.getByRole('link', { name: 'Cookies and your browser' }),
    ).toHaveAttribute('href', '#browser')
    expect(
      screen.getByRole('heading', { name: 'Cookies and your browser' }),
    ).toHaveAttribute('id', 'browser')

    const browser = section('Cookies and your browser')
    expect(
      browser.getByText(/^Opening Feast Planner adds a small script/),
    ).toHaveTextContent(
      'Opening Feast Planner adds a small script to your browser, Feast Planner’s service worker. It shows the notifications you turn on, and keeps Feast Planner’s own code, the same for everyone, so it opens without a connection. It sends nothing of its own, except the changes to your shopping list made offline, once you’re connected again, even with Feast Planner closed where your browser allows it, and, on a device you’ve turned notifications on for, the new address your browser’s push service gives it, so they keep coming.',
    )
  })

  it('says installing it as an app sends Feast Planner nothing', () => {
    render(<PrivacyPolicy />)

    expect(
      section('Cookies and your browser').getByText(
        'Installing Feast Planner as an app is done by your browser, and sends Feast Planner nothing.',
      ),
    ).toBeInTheDocument()
  })

  it('says when a household began to be told when someone plans meals', () => {
    render(<PrivacyPolicy />)

    expect(
      section('Changes').getByText(/began to tell a household’s members/),
    ).toHaveTextContent(
      'On October 26, 2026, Feast Planner began to tell a household’s members when one of them plans meals for it, in the bell and on their devices, and to keep those notices.',
    )
  })

  it('says the others in a household are told who planned which dishes, and can turn it off', () => {
    render(<PrivacyPolicy />)

    expect(
      section('Households').getByText(
        /When someone in the household plans meals/,
      ),
    ).toHaveTextContent(
      'When someone in the household plans meals for it, everyone else in it is told who planned, by their first name, and what: in Feast Planner’s bell, with each dish’s name, day and meal, and on the devices they turned notifications on for, as Notifications below says. Whoever planned isn’t told, and planning meals of your own tells nobody. Each person can turn this off for themselves on the Household page.',
    )
  })

  it('says what’s kept for each notice about the plan, and for how long', () => {
    render(<PrivacyPolicy />)

    expect(
      section('What Feast Planner keeps')
        .getByText(/^Notices about your household’s meal plan,/)
        .closest('li'),
    ).toHaveTextContent(
      'when another member plans meals for it: for each, their first name, each dish’s name, day and meal, when, and whether you’ve seen it; and whether you’ve turned them off.',
    )
    expect(
      section('Keeping and deleting').getByText(
        /Notices about your household’s meal plan are kept/,
      ),
    ).toHaveTextContent(
      'Notices about your household’s meal plan are kept for you: your newest 30, for 14 days after dishes were last added to each. Older ones aren’t shown, and are deleted the next time Feast Planner reads or writes your notices, as when you next open it. Leaving the household deletes your notices about it; the others keep theirs about meals you planned, with your first name.',
    )
  })

  it('says the push about a plan names one dish, or counts more, as the bell does, encrypted as the others are', () => {
    render(<PrivacyPolicy />)

    expect(
      section('Notifications').getByText(
        /When someone in your household plans meals for it/,
      ),
    ).toHaveTextContent(
      'When someone in your household plans meals for it, they say what the bell does: who planned, by their first name, and, for one dish, its name, meal and day, or for more, how many, and the meal, day or days they’re for, encrypted as the others are. Turning these off on the Household page stops them for you, along with new notices about plans in the bell.',
    )
  })

  it('says when the service worker began to be added for everyone', () => {
    render(<PrivacyPolicy />)

    expect(
      section('Changes').getByText(/service worker began to be added/),
    ).toHaveTextContent(
      'On October 26, 2026, Feast Planner’s service worker began to be added for everyone who opens Feast Planner, keeping a page to show when you’re offline, and this page began to cover installing Feast Planner as an app.',
    )
  })

  it('says when the browser began to remember which way to cook a recipe', () => {
    render(<PrivacyPolicy />)

    expect(
      section('Cookies and your browser').getByText(
        /Your browser also remembers a few choices/,
      ),
    ).toHaveTextContent(
      'Your browser also remembers a few choices for you, such as your meal planner settings, how your shopping list is grouped, whether you’re looking at your household’s plan or your own, and which way to cook a recipe that gives more than one; these stay in your browser.',
    )
    expect(
      section('Changes').getByText(/began to remember which way/),
    ).toHaveTextContent(
      'On October 31, 2026, your browser began to remember which way you chose to cook a recipe that gives more than one, such as in an Instant Pot or on the stovetop.',
    )
  })

  it('says that recipes read from pages a browser sends are kept with who sent them, for others only when their page matches', () => {
    render(<PrivacyPolicy />)

    const otherSites = section('Reading recipes from other sites')
    expect(
      otherSites.getByText(/keeps the recipe it found there/),
    ).toHaveTextContent(
      'Feast Planner keeps the recipe it found there, without who asked, so anyone who imports the same page in the next 90 days gets it straight away.',
    )
    expect(
      otherSites.getByText(/When you save a recipe with the extension/),
    ).toHaveTextContent(
      'When you save a recipe with the extension or the bookmark, Feast Planner keeps the recipe it read from the page your browser sent too, and that you sent it, so you can import that page again straight away. The page itself isn’t kept. Someone else who imports the page in the next 90 days gets that recipe only when the page their own browser sends, or Feast Planner’s server opens for them, shows the same recipe, so a page changed to say something else can’t pass it on. They aren’t told who sent it.',
    )
    expect(otherSites.getByText(/That you sent a page/)).toHaveTextContent(
      'That you sent a page is kept with its recipe until a newer reading of the page takes its place, or your account is deleted.',
    )
    expect(
      section('The extension and the bookmark').getByText(
        /What they send is used only/,
      ),
    ).toHaveTextContent(
      'What they send is used only to read that recipe. The page isn’t kept, but the recipe read from it is, with who sent it, for you and for others whose own page shows the same recipe, as Reading recipes from other sites says. It’s never sold, or used for anything else.',
    )
    expect(
      section('What Feast Planner keeps').getByRole('link', {
        name: 'Reading recipes from other sites',
      }),
    ).toHaveAttribute('href', '#other-sites')
    expect(
      section('Changes').getByText(/began to keep the recipes it reads/),
    ).toHaveTextContent(
      'On November 1, 2026, Feast Planner began to keep the recipes it reads from the pages the extension and the bookmark send, with who sent them, for them to import again and for others whose own page shows the same recipe.',
    )
  })

  it('says what a share link gives, to whom, for how long, and what’s kept of it', () => {
    render(<PrivacyPolicy />)

    const sharing = section('Sharing a copy of a recipe')
    expect(
      sharing.getByText(/keeps a copy of the recipe as it is then/),
    ).toHaveTextContent(/doesn’t change what the link gives/)
    expect(
      sharing.getByText(/Anyone who has the link can see/),
    ).toHaveTextContent(
      'Anyone who has the link can see that copy of the recipe and your first name, even when they aren’t signed in, and apps you send it with may show its name. Anyone signed in who opens it can add a copy to their own recipes. Feast Planner doesn’t tell you who opened it or added it.',
    )
    expect(
      sharing.getByText(/A copy someone adds is their own private recipe/),
    ).toHaveTextContent(/can’t be made public/)
    expect(sharing.getByText(/The link works for 30 days/)).toHaveTextContent(
      /You can make up to 20 links a day/,
    )
    expect(sharing.getByText(/doesn’t keep the link itself/)).toHaveTextContent(
      /deleted, with its copy of the recipe, within three days/,
    )
    expect(
      section('Public recipes').getByText(/Copies of recipes someone shared/),
    ).toBeInTheDocument()
    expect(
      section('Public recipes').getByText(/Anyone who saved one of your/),
    ).toHaveTextContent(
      /for up to 30 days, even if you make the recipe private or delete it/,
    )
    expect(sharing.getByText(/The link works for 30 days/)).toHaveTextContent(
      'The link works for 30 days, or until you stop sharing it, which turns it off straight away, from the recipe’s Share button or from the link’s own page. Pressing Share again shows the same link until then. You can make up to 20 links a day.',
    )
    expect(
      section('What Feast Planner keeps').getByRole('link', {
        name: 'Sharing a copy of a recipe',
      }),
    ).toHaveAttribute('href', '#sharing')
    expect(
      section('Keeping and deleting').getByText(/The links you make/),
    ).toHaveTextContent(/Copies people added from them stay theirs/)
    expect(
      section('Changes').getByText(/share a copy of a recipe with a link/),
    ).toHaveTextContent(
      'On November 1, 2026, you began to be able to share a copy of a recipe with a link, which keeps a copy of the recipe for anyone signed in who opens it to add to their own recipes, privately. Anyone who saved a public recipe can share it too.',
    )
  })

  it('says, on the day it changed, what the device keeps for offline, that it stays there, and who it’s deleted for', () => {
    render(<PrivacyPolicy />)

    expect(screen.getByText(`Updated ${POLICY_DATE}`)).toBeInTheDocument()
    expect(
      section('Cookies and your browser').getByText(
        /^So you can use Feast Planner offline/,
      ),
    ).toHaveTextContent(
      'So you can use Feast Planner offline, it also keeps copies of what you see on your device: your account’s details, such as your name and email address, your recipes, your meal plan, your shopping list, your pantry and the swaps you keep, your household’s details and the photos you’ve seen, and the recipes planned for the week ahead, with their photos, even those you haven’t opened. Changes to your shopping list made offline are kept there too, until they’re sent. They stay on that device. Signing out deletes them, and someone else who signs in on the device never sees them, as they’re deleted first.',
    )
    expect(
      section('Changes').getByText(/began to keep copies of what you see/),
    ).toHaveTextContent(
      'On November 19, 2026, Feast Planner’s service worker began to keep copies of what you see on your device, so you can use Feast Planner offline, until you sign out, and to send the changes to your shopping list made offline once you’re connected again.',
    )
  })

  it('says that nothing goes to any AI when writing a recipe with your own assistant, and when that began', () => {
    render(<PrivacyPolicy />)

    const assistant = section('Writing recipes with your own AI assistant')
    expect(
      assistant.getByText(
        /doesn’t send anything to that assistant or to any AI/,
      ),
    ).toBeInTheDocument()
    expect(
      assistant.getByText(/^Links to chats with an assistant aren’t read/),
    ).toBeInTheDocument()
    expect(
      section('Changes').getByText(/writing recipes with your own AI/),
    ).toHaveTextContent(
      'On December 16, 2026, this page began to cover writing recipes with your own AI assistant.',
    )
  })

  it('says, on the day it changed, that only an answer in the prompt’s format is labelled “ai drafted”', () => {
    render(<PrivacyPolicy />)

    expect(
      section('Writing recipes with your own AI assistant').getByText(
        /^The answer you paste is read in your browser/,
      ),
    ).toHaveTextContent(
      'The answer you paste is read in your browser and kept only if you save the recipe, like any recipe you add. An answer in the prompt’s format is labelled “ai drafted”, which you can remove.',
    )
    expect(
      section('Changes').getByText(/only when it’s in the prompt’s format/),
    ).toHaveTextContent(
      'On December 29, 2026, Feast Planner began to label a pasted answer “ai drafted” only when it’s in the prompt’s format.',
    )
  })

  it('says, on the day it changed, that a pantry copied for your own assistant goes only to the clipboard', () => {
    render(<PrivacyPolicy />)

    expect(
      section('Writing recipes with your own AI assistant').getByText(
        /^When you copy your pantry for your assistant/,
      ),
    ).toHaveTextContent(
      'When you copy your pantry for your assistant, Feast Planner puts the names of the things in it, and the days any expire, on your clipboard. It doesn’t send them anywhere: they go only where you paste them.',
    )
    expect(
      section('Changes').getByText(/copying your pantry/),
    ).toHaveTextContent(
      'On December 29, 2026, this page began to cover copying your pantry for your own AI assistant.',
    )
  })

  it('says what the pantry keeps, whose it is in a household, when it’s deleted, and when that began', () => {
    render(<PrivacyPolicy />)

    expect(
      section('What Feast Planner keeps')
        .getByText(/^What you add\./)
        .closest('li'),
    ).toHaveTextContent('and your pantry: the names of the things you add')
    expect(
      section('Households').getByText(/its pantry is the one you use/),
    ).toHaveTextContent(
      'While you’re in a household, its pantry is the one you use. When you make a household, or join one whose pantry is empty, your pantry moves into it and stays with the household if you leave. Otherwise your own pantry is kept, and used again if you leave.',
    )
    const deleting = section('Keeping and deleting')
    expect(deleting.getByText(/^What you add is kept/)).toHaveTextContent(
      'Things in your pantry, and the swaps you keep, are kept until you or someone in your household takes them out.',
    )
    expect(deleting.getByText(/Leaving a household/)).toHaveTextContent(
      'A household’s pantry and swaps are deleted with the household.',
    )
    expect(
      section('Changes').getByText(/began to keep a pantry/),
    ).toHaveTextContent(
      'On December 26, 2026, Feast Planner began to keep a pantry for you, or for your household while you’re in one: the names of the things you have at home, and the day someone last said they had each.',
    )
  })

  it('says what the swaps you keep are, that a shared copy hasn’t them, whose they are in a household, when they’re deleted, and when that began', () => {
    render(<PrivacyPolicy />)

    expect(
      section('What Feast Planner keeps')
        .getByText(/^What you add\./)
        .closest('li'),
    ).toHaveTextContent(
      'and the swaps you keep for recipes: for an ingredient of a recipe, what you use instead.',
    )
    expect(
      section('Sharing a copy of a recipe').getByText(/keeps a copy/),
    ).toHaveTextContent(
      'its photo’s address. The swaps you keep aren’t in it. Changing or deleting',
    )
    expect(
      section('Households').getByText(/its pantry is the one you use/),
    ).toHaveTextContent(
      'When you make a household, or join one that keeps no swaps yet, the swaps you keep for recipes move into it and stay with the household if you leave. Otherwise yours are kept, and used again if you leave. Nobody outside the household sees them, not even a recipe’s maker.',
    )
    expect(
      section('Keeping and deleting').getByText(/^What you add is kept/),
    ).toHaveTextContent('A swap is deleted with its recipe.')
    expect(
      section('Changes').getByText(/the swaps you keep/),
    ).toHaveTextContent(
      'On December 29, 2026, this page began to cover the swaps you keep for recipes.',
    )
  })

  it('says the pantry keeps whether you always have each thing, and when that began', () => {
    render(<PrivacyPolicy />)

    expect(
      section('What Feast Planner keeps')
        .getByText(/^What you add\./)
        .closest('li'),
    ).toHaveTextContent(
      'the day someone last said they had each, and whether you always have it;',
    )
    expect(
      section('Changes').getByText(/whether you always have/),
    ).toHaveTextContent(
      'On December 26, 2026, Feast Planner began to keep whether you always have each thing in your pantry.',
    )
  })

  it('says the days the pantry keeps for each thing, and when that began', () => {
    render(<PrivacyPolicy />)

    expect(
      section('What Feast Planner keeps')
        .getByText(/^What you add\./)
        .closest('li'),
    ).toHaveTextContent(
      'and your pantry: the names of the things you add, the day each was stored, the day it expires if someone sets one, the day someone last said they had each, and whether you always have it;',
    )
    expect(
      section('Changes').getByText(/the day each thing in your pantry/),
    ).toHaveTextContent(
      'On December 26, 2026, Feast Planner began to keep the day each thing in your pantry was stored, and the day it expires if someone sets one.',
    )
  })

  it('says the pantry’s add field can be dictated into too, and when that began', () => {
    render(<PrivacyPolicy />)

    expect(
      section('Adding things by voice').getByText(/^The microphone buttons/),
    ).toHaveTextContent(
      'The microphone buttons beside “Add to the list” on your shopping list and “Add what you have” in your pantry use your browser’s own speech recognition.',
    )
    expect(
      section('Changes').getByText(/adding things to your pantry by voice/),
    ).toHaveTextContent(
      'On December 26, 2026, this page began to cover adding things to your pantry by voice.',
    )
  })

  it('says where receipt photos go, what they show, what’s kept, and when AI reads and swap ideas are deleted', () => {
    render(<PrivacyPolicy />)

    const receipts = section('Reading receipts')
    expect(
      receipts.getByText(/^When you add things to your pantry/),
    ).toHaveTextContent(
      'When you add things to your pantry from a receipt, your browser makes the photo smaller and sends it to Feast Planner’s server. The server sends it to an AI model, through Vercel AI Gateway, to read the food on it.',
    )
    // A receipt can carry personal details, so the photos section's
    // "Nothing about you is sent with it." isn't said here
    expect(receipts.getByText(/^A receipt can show/)).toHaveTextContent(
      'A receipt can show the store, the date and time, the last digits of a card, a loyalty number or a name. The AI model gets the whole photo, but is asked for the food names only. You can leave the top and bottom of the receipt out of the photo.',
    )
    expect(receipts.queryByText(/Nothing about you/)).not.toBeInTheDocument()
    expect(receipts.getByText(/^Feast Planner asks Vercel/)).toHaveTextContent(
      'Feast Planner asks Vercel to send receipt photos only to AI companies that have agreed not to train on them. How long the AI company keeps the photo is up to its own terms and privacy policy.',
    )
    expect(
      receipts.getByText(/^Feast Planner doesn’t keep the photo/),
    ).toHaveTextContent(
      'Feast Planner doesn’t keep the photo. It asks the AI for food names only, drops anything that looks like a price, a long number or a web address, and adds to your pantry only the names you tick.',
    )

    const keeps = section('What Feast Planner keeps')
    expect(
      keeps.getByText(/^When AI read a page, photo or receipt/).closest('li'),
    ).toHaveTextContent(
      'When AI read a page, photo or receipt, or gave swap ideas, for you, to keep to the daily limits. These times are deleted within two days.',
    )
    expect(keeps.getByText(/^It’s used only to run/)).toHaveTextContent(
      'read recipes from the pages and photos you give it, read the receipts you add to your pantry,',
    )
    // Receipt photos aren't kept
    const whoElse = section('Who else handles it')
    expect(whoElse.getByText(/hosts Feast Planner/)).toHaveTextContent(
      'which hosts Feast Planner and keeps the photos you add to recipes,',
    )
    expect(whoElse.getByText(/through Vercel AI Gateway/)).toHaveTextContent(
      'which get a page’s address and text, a recipe’s title and ingredients when you ask for swap ideas, or the photos of recipes and receipts you add, as above.',
    )
    expect(
      section('Keeping and deleting').getByText(/^What you add is kept/),
    ).toHaveTextContent(
      'The times AI read something or gave swap ideas for you are deleted within two days. Swap ideas AI gave are deleted within 91 days of when it gave them.',
    )
    expect(
      section('Changes').getByText(/began to send the receipt photos/),
    ).toHaveTextContent(
      'On December 26, 2026, Feast Planner began to send the receipt photos you add to an AI model, through Vercel AI Gateway, to read the food on them. It doesn’t keep the photos.',
    )
  })

  it('says, on the day it changed, what swap ideas send to AI, what’s kept of them and for how long', () => {
    render(<PrivacyPolicy />)

    expect(POLICY_DATE).toBe('December 30, 2026')
    expect(
      section('Swap ideas from AI')
        .getAllByRole('listitem')
        .map(item => item.textContent?.replaceAll(/\s+/g, ' ').trim()),
    ).toEqual([
      'When you ask for swap ideas on a recipe, Feast Planner’s server sends the recipe’s title and up to 60 of its ingredient lines to an AI model, through Vercel AI Gateway. Nothing about you is sent with it.',
      'Feast Planner asks Vercel to send them only to AI companies that have agreed not to train on them. How long the AI company keeps them is up to its own terms and privacy policy.',
      'Feast Planner keeps the ideas for 90 days, so the next person who asks the same about a recipe with the same words gets them without asking AI again. They’re kept with a fingerprint of the recipe’s title and ingredients, which could tell which recipe they were for, but not with who asked.',
      'An idea you keep becomes one of your swaps. One a recipe’s maker adds becomes part of the recipe.',
    ])
    const kept = section('What Feast Planner keeps')
      .getByText(/^Swap ideas AI gave,/)
      .closest('li')
    expect(kept).toHaveTextContent(
      'Swap ideas AI gave, for 90 days, with a fingerprint of the recipe’s title and ingredients but not who asked, as Swap ideas from AI says.',
    )
    expect(
      within(kept as HTMLElement).getByRole('link', {
        name: 'Swap ideas from AI',
      }),
    ).toHaveAttribute('href', '#swap-ideas')
    expect(
      section('Changes').getByText(/when you ask for swap ideas/),
    ).toHaveTextContent(
      'On December 30, 2026, Feast Planner began to send a recipe’s title and ingredients to an AI model, through Vercel AI Gateway, when you ask for swap ideas, and to keep the ideas for 90 days.',
    )
  })

  it('says what the reminder of the day’s meals keeps and says, when it comes, and how to stop it', () => {
    render(<PrivacyPolicy />)

    expect(
      section('What Feast Planner keeps')
        .getByText(/^Your reminder of the day’s meals,/)
        .closest('li'),
    ).toHaveTextContent(
      'if you turn it on: that it’s on, the hour and time zone it comes at, the last day it was sent, or found nothing planned, and when you turned it on and last changed it.',
    )
    const notifications = section('Notifications')
    expect(
      notifications.getByText(/If you turn on the reminder of today’s meals/),
    ).toHaveTextContent(
      'If you turn on the reminder of today’s meals on the Account page, once a day, at the hour you choose in your time zone, they say the meals planned for that day on your own plan and your household’s, by each dish’s name and meal, such as “Dinner: Chili with Rice”, encrypted as the others are. They come only on days with meals planned by then, and once at most, unless you turn the reminder off and back on that day for a later hour. Turning the reminder off on the Account page stops them, and deletes what’s kept about it.',
    )
    expect(
      notifications.getByRole('link', { name: 'Account' }),
    ).toHaveAttribute('href', '/account?open=device')
    expect(
      section('Keeping and deleting').getByText(/Your reminder of the day’s/),
    ).toHaveTextContent(
      'Your reminder of the day’s meals is kept while it’s on. Turning it off deletes it, as does deleting your account.',
    )
    expect(
      section('Changes').getByText(/began to offer a daily reminder/),
    ).toHaveTextContent(
      'On November 11, 2026, Feast Planner began to offer a daily reminder of the day’s meals, which keeps the hour and time zone it comes at, the last day it was sent, and when it was turned on and last changed.',
    )
  })

  it('says who to write to, to delete an account or report a recipe', () => {
    render(<PrivacyPolicy />)

    const deleting = section('Keeping and deleting')
    const asks = [
      deleting.getByText(/To delete your account/),
      deleting.getByText(/To report a public recipe/),
      screen.getByRole('region', { name: 'Questions' }),
    ]
    for (const ask of asks) {
      expect(
        within(ask).getByRole('link', { name: PRIVACY_CONTACT }),
      ).toHaveAttribute('href', `mailto:${PRIVACY_CONTACT}`)
    }
  })

  it('says what supporting Feast Planner keeps, that Stripe takes the payments, what deleting does, and when that began', () => {
    render(<PrivacyPolicy />)

    expect(
      section('What Feast Planner keeps')
        .getByText(/^Your support,/)
        .closest('li'),
    ).toHaveTextContent(
      'Your support, if you choose to support Feast Planner: your customer ID at Stripe, and the tier you support it at while you do. Stripe keeps your card and payments, not Feast Planner.',
    )
    expect(
      section('What Feast Planner keeps').getByText(/^It’s used only to run/),
    ).toHaveTextContent(
      'send the notifications you turn on, and take the payments you choose to make to support it.',
    )
    const stripe = section('Who else handles it')
      .getByText(/^Stripe$/)
      .closest('li')
    expect(stripe).toHaveTextContent(
      'Stripe, which takes the payments you choose to make to support Feast Planner. It gets your name and email address from Feast Planner, and your payment details from you, and keeps them under its own privacy policy.',
    )
    expect(
      within(stripe as HTMLElement).getByRole('link', {
        name: 'privacy policy',
      }),
    ).toHaveAttribute('href', 'https://stripe.com/privacy')
    expect(
      section('Keeping and deleting').getByText(/^Your tier is kept/),
    ).toHaveTextContent(
      'Your tier is kept while you support Feast Planner, and your customer ID at Stripe until your account is deleted. Deleting your account cancels your support and deletes your customer at Stripe, which keeps records of your past payments as the law requires.',
    )
    expect(
      section('Changes').getByText(/began to take the payments/),
    ).toHaveTextContent(
      'On December 26, 2026, Feast Planner began to take the payments you choose to make to support it, through Stripe, and to keep your customer ID at Stripe and the tier you support it at.',
    )
  })
})
