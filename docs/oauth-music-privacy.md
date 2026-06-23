# OAuth and music data notes

This is the implementation note for Google/Apple sign-in and Spotify listening links.

## Accounts

- Google and Apple sign-in create a `UserAuthProvider` row with the provider subject (`sub`) as the stable identity.
- Email addresses are used only for account linking when the provider says the email is verified and the matching Zoe account is already verified.
- OAuth-only users have no password hash. They can finish onboarding in the complete-profile screen by confirming display name and handle.
- Deleting a Zoe account cascades provider links, connected Spotify rows, sessions, posts, rankings, shorts, and comments through Prisma relations.

## Spotify

- Spotify connection uses Authorization Code with PKCE and server-managed state.
- Zoe stores encrypted Spotify access/refresh tokens only for the connected-account feature. Disconnecting Spotify clears stored tokens and marks the connection disconnected.
- V1 does not stream, download, cache audio, or expose standalone preview clips. Listening opens Spotify app links first and falls back to Spotify web URLs.
- Spotify metadata and artwork are stored on Zoe objects so rankings and posts remain readable after disconnect. Existing public links are preserved.
- Spotify artwork should be rendered with its original shape: no crop, logo overlay, blur, or animation.

## Environment

Server:

- `GOOGLE_OAUTH_CLIENT_IDS`
- `APPLE_BUNDLE_ID`
- `SPOTIFY_CLIENT_ID`
- `SPOTIFY_CLIENT_SECRET`
- `OAUTH_TOKEN_ENCRYPTION_KEY`

App:

- `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`
- `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID`
- `EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID`

## User-facing copy

Settings should tell users that Spotify is used to open listening links and personalize music search market/country. Google and Apple are used only for authentication unless Zoe adds a separate consented data scope later.
