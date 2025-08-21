#!/bin/bash

set -e

echo "Building and running Android Instant App..."

# Clean up previous builds
sh scripts/cleanup.bash
./gradlew clean

# Build the instant app bundle
echo "Building instant app bundle..."
./gradlew appInstant:bundleRelease

# Check if bundletool is available
if ! command -v bundletool &> /dev/null; then
    echo "bundletool not found. Installing..."
    # Download bundletool (you may need to adjust the version)
    curl -L -o bundletool.jar https://github.com/google/bundletool/releases/latest/download/bundletool-all-1.17.2.jar
    echo '#!/bin/bash' > bundletool
    echo 'java -jar bundletool.jar "$@"' >> bundletool
    chmod +x bundletool
    export PATH=$PATH:$(pwd)
fi

# Build APKs from bundle
echo "Building APKs from bundle..."
bundletool build-apks \
    --bundle=appInstant/build/outputs/bundle/release/appInstant-release.aab \
    --output=local_app.apks \
    --connected-device \
    --ks=app/debug.keystore \
    --ks-pass=pass:android \
    --ks-key-alias=androiddebugkey \
    --key-pass=pass:android

# Unzip APKs for testing
echo "Extracting APKs for testing..."
unzip local_app.apks -d testing_locally

# Check if instant app APK exists
if [ -d "testing_locally/instant" ]; then
    echo "Instant app APK found. Installing..."
    
    # Install the instant app
    adb install-multiple testing_locally/instant/*.apk
    
    # Launch the instant app
    echo "Launching instant app..."
    adb shell am start -n com.virostarterkit/com.virostarterkit.MainActivity
    
    echo "Instant app launched successfully!"
else
    echo "No instant app APK found. Checking contents..."
    ls -la testing_locally/
fi
