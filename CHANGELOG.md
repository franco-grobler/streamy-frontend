# Changelog

Every release's changes, from its conventional commits (`cliff.toml`).

## [1.0.0] - 2026-11-30

### Features

- Scaffold the Vue 3 app with Vite, strict TypeScript and Vitest (#1)
- **tokens:** Add two-tier design tokens and enforce them with stylelint (#6)
- **api:** Generate a domain API per backend module and provide it to the app (#8)
- Add the app shell with a skip link, header and managed focus (#9)
- Show trending videos on the home page (#10)
- Open a video on its own watch page
- Search videos from the header (#58)
- Suggest searches as the viewer types (#59)
- Suggest videos to watch next (#21)
- Show a playlist on its own page (#60)
- Play through a playlist on the watch page (#22)
- Show a channel's page by its handle (#61)
- Link channels to their pages across the app (#23)
- Hold a session and send its token with every request (#62)
- Sign in, and show who is signed in (#24)
- Create an account (#25)
- Create a channel (#26)
- Search channels and playlists as well as videos (#27)
- Show a channel's public playlists on its page (#28)
- Narrow trending to a category on the home page (#29)
- Show signed-in viewers their own feed and subscriptions (#30)
- Show and manage the viewer's watch history (#31)
- List the viewer's liked videos and Watch later (#37)
- Save a video to Watch Later and the viewer's playlists (#35)
- Manage the viewer's playlists (#36)
- Reorder and remove the videos of your own playlist (#40)
- Like videos and subscribe to channels (#33)
- Post comments and replies (#38)
- Rate and report comments (#41)
- Edit and delete your own comments (#42)
- Notifications, with a bell and an inbox in the header (#34)
- Notification settings (#39)
- Set how much each subscribed channel notifies you (#43)
- Account settings, starting with the profile (#45)
- Viewer preferences in the account settings (#46)
- Delete the account from its settings (#47)
- Open the studio, with your channel and your videos (#32)
- Upload a file in parts, straight to storage (#44)
- Upload a video from the studio (#48)
- Edit a video's details, publish it, or delete it (#49)
- Change a video's thumbnail (#50)
- Add, replace and remove a video's captions (#51)
- Change your channel's details, avatar and banner (#52)
- Draw a figure over time as an accessible line chart (#53)
- See how your channel and its videos are doing (#54)
- See how each video is doing (#56)
- See the channel's latest hours as they happen (#57)
- **api:** Take new notification kinds and traffic sources as they come (#68)
- Ask whether the viewer subscribes to one channel (#71)
- Show whether watch history is paused as the history page opens (#69)
- Let a channel replace its avatar or banner alone (#70)
- Show each history entry from the video the history carries (#72)
- Start each channel's bell at the level it is set to (#78)
- Confirm deleting your account with your password (#74)
- Show each subscribed channel from the list, not a request per row (#77)
- Ask the API for the viewer's channel instead of remembering one (#75)
- Show what is popular while nothing is trending (#80)
- Mark a video age-restricted, and say when restricted mode hides one (#81)

### Fixes

- **ci:** Read a pull request's comments in one call (#82)

### Refactoring

- Share the analytics report pieces (#55)

### Build

- Gate CSS, Markdown, duplication, dead code and spelling (#3)

