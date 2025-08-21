/**
 * @format
 * Instant App Entry Point
 */

import React from 'react';
import { AppRegistry } from 'react-native';
import { name as appName } from './app.json';
import InstantARApp from './src/components/InstantARApp';
import ErrorBoundary from './src/components/ErrorBoundary';

const InstantApp = () => (
  <ErrorBoundary>
    <InstantARApp />
  </ErrorBoundary>
);

AppRegistry.registerComponent(appName, () => InstantApp);
