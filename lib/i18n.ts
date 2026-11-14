/**
 * Single source of UI copy. To add Slovak, add a `sk` entry with the same
 * shape and pass its locale through getDictionary(); no page rewrites needed.
 */
export const dictionaries = {
  en: {
    brand: {
      name: "BAG ID",
      tagline: "NFC luggage identification",
    },
    nav: {
      how: "How it works",
      features: "Features",
      faq: "FAQ",
      login: "Log in",
      start: "Get started",
      dashboard: "Dashboard",
    },
    hero: {
      eyebrow: "NFC luggage identification",
      title: "Your luggage. Always identifiable.",
      body: "A smarter way to identify your luggage. Tap your BAG ID tag and let your luggage speak for itself.",
      primary: "Get started",
      secondary: "How it works",
      trust: ["No app required", "iPhone and Android", "Private by default"],
    },
    steps: {
      eyebrow: "How it works",
      title: "Three steps. Then it just works.",
      body: "One tag, one private profile. You stay in control of what a finder can see.",
      items: [
        {
          title: "Attach",
          body: "Fix your BAG ID tag to a suitcase, backpack or travel bag. No battery, no charging, no app.",
        },
        {
          title: "Activate",
          body: "Create your account and enter the activation code from your tag. Build your luggage profile in a minute.",
        },
        {
          title: "Identify",
          body: "If your luggage is found, a tap opens your profile. The finder can message you straight away.",
        },
      ],
    },
    features: {
      eyebrow: "Features",
      title: "Everything a lost bag needs. Nothing it doesn't.",
      body: "BAG ID is deliberately simple: an identification tag that works, and a profile you can keep current.",
      items: [
        {
          title: "A profile for every bag",
          body: "Each tag has its own page with the details that help someone recognise your luggage.",
        },
        {
          title: "Edit anything, anytime",
          body: "Change your flight, phone number or description. The profile behind the tag updates instantly.",
        },
        {
          title: "Tap to identify",
          body: "Most modern phones read NFC natively. No app to install for you or for the finder.",
        },
        {
          title: "Private contact",
          body: "Messages reach your inbox without publishing your email or phone number.",
        },
        {
          title: "No app for the finder",
          body: "The profile opens in the phone's browser. Nothing to download, nothing to explain.",
        },
        {
          title: "Compatible with NFC phones",
          body: "Works with NFC-enabled iPhones and Android phones. A QR code on the tag can serve as a fallback.",
        },
      ],
    },
    finder: {
      eyebrow: "What a finder sees",
      title: "A page that answers the only question that matters.",
      body: "Who does this bag belong to, and how do I reach them? Your public profile shows just enough to help, and nothing you did not choose to share.",
      points: [
        "Your name, or only your luggage details",
        "The bag's photo, colour and distinguishing marks",
        "Travel details only while they are relevant",
        "A direct message form that hides your contact details",
      ],
    },
    privacy: {
      eyebrow: "Privacy",
      title: "Your contact details stay yours.",
      body: "Every field has a switch. Email and phone start private. Lost mode can bring the contact form forward without revealing either.",
      points: [
        {
          title: "Private by default",
          body: "Email and phone are hidden until you decide otherwise. Finders message you through BAG ID.",
        },
        {
          title: "You choose what is public",
          body: "Name, photo and travel details each have their own visibility setting.",
        },
        {
          title: "Travel details expire",
          body: "Turn on auto-hide and outdated travel information disappears after your return date.",
        },
      ],
    },
    faq: {
      title: "Questions, answered.",
      body: "Practical answers before you attach anything to your luggage.",
      items: [
        {
          q: "Do I need to install an application?",
          a: "No. BAG ID runs in the browser. You create and edit your profile online, and a finder simply taps the tag to open it.",
        },
        {
          q: "Does BAG ID work internationally?",
          a: "Yes. The profile is a webpage, so it opens anywhere with a mobile data connection. The tag itself needs no power or network.",
        },
        {
          q: "What happens if I change my phone number?",
          a: "Update it in your dashboard. The tag keeps the same URL, so nothing needs to be rewritten or reprinted.",
        },
        {
          q: "Can I edit my luggage information?",
          a: "Any time. Change the description, flight, dates or photos, and the public profile reflects it immediately.",
        },
        {
          q: "What happens if I lose my luggage?",
          a: "Switch on lost mode. Your public profile shows a clear lost notice, and the contact button becomes the most prominent element on the page.",
        },
        {
          q: "Does BAG ID track my location?",
          a: "No. BAG ID is an NFC identification tag, not a GPS tracker. It contains no battery, no radio and no location hardware.",
        },
        {
          q: "What if my phone does not support NFC?",
          a: "NFC tags can carry a printed QR code as a fallback. Any phone with a camera can scan it and open the same profile.",
        },
      ],
    },
    cta: {
      title: "Give your luggage a way to speak.",
      body: "Create your BAG ID account, activate your tag and be reachable the next time a bag goes missing.",
      button: "Create your account",
    },
    footer: {
      product: "Product",
      account: "Account",
      legal: "Legal",
      terms: "Terms",
      privacy: "Privacy",
      disclaimer:
        "BAG ID is an NFC identification tag, not a GPS tracker. It does not provide location tracking.",
      rights: "All rights reserved.",
    },
    auth: {
      loginTitle: "Welcome back",
      loginBody: "Log in to manage your tags and luggage profiles.",
      registerTitle: "Create your BAG ID account",
      registerBody: "One account for all your tags. Activation takes about a minute.",
      forgotTitle: "Reset your password",
      forgotBody: "Enter your email and we will send you a secure reset link.",
      resetTitle: "Choose a new password",
      resetBody: "Pick something you have not used elsewhere.",
      fullName: "Full name",
      email: "Email address",
      password: "Password",
      confirmPassword: "Confirm password",
      newPassword: "New password",
      terms: "I agree to the Terms and the Privacy Policy.",
      noAccount: "No account yet?",
      haveAccount: "Already have an account?",
      forgotLink: "Forgot your password?",
      backToLogin: "Back to log in",
    },
    publicProfile: {
      foundNote: "Found this luggage? Contact its owner using the form below.",
      contactCta: "Contact owner",
      lostLabel: "Lost luggage",
      lostBody: "This luggage is missing. If you have found it, please contact the owner.",
      luggageDetails: "Luggage details",
      identifying: "How to recognise it",
      travel: "Travel details",
      owner: "Owner",
      messageTitle: "Send a message to the owner",
      messageBody: "Your message goes straight to the owner's private BAG ID inbox.",
      name: "Your name",
      email: "Your email",
      message: "Where did you find it?",
      send: "Send message",
      sending: "Sending…",
      sentTitle: "Message sent",
      sentBody: "Thank you. The owner will see your message in their BAG ID inbox.",
      inactiveTitle: "This tag is not active",
      inactiveBody:
        "The owner has deactivated this BAG ID tag, so its profile is hidden. If you found this luggage, please hand it to the nearest lost-and-found desk.",
      unassignedTitle: "This tag has not been activated yet",
      unassignedBody:
        "This BAG ID tag is not linked to a luggage profile. If it is yours, activate it from your dashboard.",
      notFoundTitle: "Profile not found",
      notFoundBody: "This link does not match a BAG ID tag. Check the address or scan the tag again.",
    },
    common: {
      save: "Save changes",
      saving: "Saving…",
      cancel: "Cancel",
      edit: "Edit profile",
      viewPublic: "View public profile",
      back: "Back",
      optional: "optional",
      loading: "Loading…",
    },
  },
} as const;

export type Locale = keyof typeof dictionaries;
export const defaultLocale: Locale = "en";

export function getDictionary(locale: Locale = defaultLocale) {
  return dictionaries[locale];
}

/** Default dictionary, used directly by server and client components. */
export const t = dictionaries[defaultLocale];
