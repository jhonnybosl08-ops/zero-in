# Zero In

A camera web app that finds the best shot in the live view, helps you line it up, and develops the photo with film looks. It runs entirely in the browser: photos are kept on the device and never uploaded.

Open it at https://jhonnybosl08-ops.github.io/zero-in/

On an iPhone, open that link in Safari, tap Share, then **Add to Home Screen**.

## Files

- `engine.js` finds and tracks the shot
- `develop.js` holds the looks, adjustments and borders
- `app.js` runs the camera, gallery and editor
- `poses.js` holds the pose outlines
- `sw.js` keeps the app available offline. Change its cache name with every release
- `vendor/` is Google's MediaPipe Tasks Vision and its models, under the Apache 2.0 license
