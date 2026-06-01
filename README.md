# Truflux BlueView 1.0.2 — Logo-Enabled Full Screen Project Image Sequence Viewer

Truflux BlueView is a mobile-first image sequence viewer. Version 1.0.2 updates the sequence viewer to full-screen mode where only `<`, `>`, and `X` controls are visible over the image. Admin users create **main projects**, create **sub-projects / screen groups** under each main project, upload images under the sub-projects, arrange the image sequence, and generate secure custom URLs that are valid for 48 hours.

## Updated Project Structure

The app now follows this hierarchy:

```text
Main Project
  └── Sub-Project / Screen Group
        └── Images in configured sequence
```

Example included in the default data:

```text
Raksha-Secure-gig-ID
  ├── Raksha-Login-Screen
  ├── Raksha-Registration-Screen
  └── Raksha-Police-Approval
```

Images are uploaded only inside sub-projects. A 48-hour custom URL is generated for one or more main projects. The viewer opens on mobile as:

```text
Select Main Project → Select Sub-Project → View Images Sequentially
```

## Included Features

- Admin login
- Main project provisioning
- Sub-project / screen group provisioning
- Image upload under sub-projects
- Image sequence configuration
- Caption editing
- 48-hour custom URL generation
- Mobile-first landing page
- Main project selection buttons
- Sub-project selection buttons
- Full-screen sequential image display
- Only `<`, `>`, and `X` controls visible in image sequence mode
- Mobile swipe navigation
- Expired/invalid link handling
- Access logs
- Blue color scheme
- Windows and Mac startup scripts

## Default Admin Login

```text
Username: admin
Password: admin123
```

## Steps to Run on Windows

1. Extract the ZIP file.
2. Open the extracted folder.
3. Double-click:

```text
scripts/start-windows.bat
```

4. Open the app in your browser:

```text
http://localhost:3000
```

## Steps to Run on Mac

1. Extract the ZIP file.
2. Open Terminal inside the extracted folder.
3. Run:

```bash
chmod +x scripts/start-mac.command
./scripts/start-mac.command
```

4. Open:

```text
http://localhost:3000
```

## Admin Usage Flow

1. Login as admin.
2. Go to **Main Projects**.
3. Create a main project, for example:

```text
Raksha-Secure-gig-ID
```

4. Go to **Sub-Projects**.
5. Create sub-projects under the main project, for example:

```text
Raksha-Login-Screen
Raksha-Registration-Screen
Raksha-Police-Approval
```

6. Go to **Images & Sequence**.
7. Select a sub-project.
8. Upload images under that sub-project.
9. Edit the image sequence numbers if needed.
10. Go to **48-hour Links**.
11. Select one or more main projects.
12. Generate the custom URL.
13. Open the URL on a mobile phone.

## Viewer Flow

1. Open the generated `/view/<token>` URL.
2. Select the main project.
3. Select the sub-project/screen group.
4. View images one by one in full-screen mode.
5. Only these controls are shown over the image:

```text
< Previous
> Next
X Exit
```

## Storage

This prototype uses local JSON storage:

```text
data/db.json
```

Images are stored as local base64 data URLs inside the JSON file for a simple localhost prototype. For production, move image storage to S3, Cloudflare R2, Azure Blob, or another object storage service.

## Version

```text
Product: Truflux BlueView
Version: 1.0.2
Release: Logo-Enabled Full Screen Project Image Sequence Viewer
Structure: Main Project → Sub-Project → Image Sequence
```


## Version 1.0.2 Update

The image sequence viewer has been changed to a full-screen experience. Once a sub-project is opened, the screen shows the image edge-to-edge with only:

```text
<   Previous image
>   Next image
X   Exit viewer
```

All other viewer controls such as title, caption, footer, project name, and image counter are hidden in image sequence mode.


## Version 1.0.2 Update

Settings now includes logo upload. The uploaded logo is stored in the local JSON database as a data URL for this prototype and displayed on:

- Admin login/dashboard branding
- Mobile main project landing page
- Mobile sub-project selection page
- Invalid/expired link page

The actual full-screen image sequence remains intentionally clean and only shows `<`, `>`, and `X`.
