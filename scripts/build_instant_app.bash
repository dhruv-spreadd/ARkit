#!/bin/bash

set -e

echo "Building Android Instant App variant..."

cd android

# Clean previous builds
./gradlew clean

# Build the instant app variant
echo "Building instant app bundle..."
./gradlew assembleInstantRelease

# Check if the build was successful
if [ $? -eq 0 ]; then
    echo "✅ Instant app built successfully!"
    echo "📱 APK location: app/build/outputs/apk/instant/release/app-instant-release.apk"
    
    # Install on connected device if available
    if adb devices | grep -q "device$"; then
        echo "📱 Installing on device..."
        adb install app/build/outputs/apk/instant/release/app-instant-release.apk
        
        echo "🚀 Launching instant app..."
        adb shell am start -n com.virostarterkit.instant/com.virostarterkit.MainActivity
    else
        echo "⚠️  No device connected. Connect a device to install and test."
    fi
else
    echo "❌ Build failed!"
    exit 1
fi
