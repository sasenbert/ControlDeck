# ControlDeck

ControlDeck turns your Android phone into a customizable control panel for your Windows PC. Build button pages for the actions you use most, then tap to switch OBS scenes, control Discord, adjust audio, manage media, launch apps, or run shortcuts.

- [Download for Windows](https://github.com/sasenbert/ControlDeck/releases/latest/download/ControlDeck-Setup.exe)
- [Download for Android](https://github.com/sasenbert/ControlDeck/releases/latest/download/ControlDeck.apk)

## Features

- Create profiles and pages with custom buttons, labels, icons, and colors.
- Show up to 15 buttons on screen at once.
- Control OBS, Discord voice, media playback, system audio, apps, and Windows shortcuts.
- Check CPU, GPU, and memory usage from your phone.
- Keep ControlDeck running in the Windows system tray after closing the editor.
- Choose dark or light mode and set your own accent color.

## Get started

Install both apps and connect your devices to the same local network. Open **Devices** in the Windows app, choose **Pair with PC** on Android, and scan the QR code. Add actions in the Windows editor; they sync to your phone.

Windows 10 (version 2004 or later) or Windows 11, 64-bit, is required. The Android app requires Android 7 or later. Discord controls require access to Discord RPC.

For voice and text buttons, connect the Discord desktop client in Settings. Select a server and channel with **Choose channel**, or right-click the channel in Discord, copy its link and paste it into the button editor. The link can be saved before connecting. Joining requires a server voice channel and permission to enter it.

Use the grid button to choose rows and columns per screen. Change the total button count separately to add more screens. Android swaps rows and columns in portrait and keeps button order. Buttons marked **Setup needed** stay disabled until their settings are complete.

Open **•••** beside the profile selector in the Windows editor to export one profile or all profiles to a `.controldeck` file. Choose **Export all profiles** to keep links between profiles on another PC. **Import profiles** adds copies without replacing existing profiles. Files include button images, paths and macro text in plain JSON. Review them before sharing and only import files you trust. Device pairings and saved integration credentials stay on the PC.
