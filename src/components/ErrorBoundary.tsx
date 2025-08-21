import React, { Component, ErrorInfo, ReactNode } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
    this.setState({
      error,
      errorInfo,
    });
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.errorContainer}>
          <Text style={styles.errorTitle}>🚨 App Crashed!</Text>
          <Text style={styles.errorText}>
            Something went wrong. Here's what happened:
          </Text>

          {this.state.error && (
            <View style={styles.errorDetails}>
              <Text style={styles.errorLabel}>Error:</Text>
              <Text style={styles.errorMessage}>
                {this.state.error.message}
              </Text>

              {this.state.error.stack && (
                <>
                  <Text style={styles.errorLabel}>Stack Trace:</Text>
                  <Text style={styles.errorStack}>
                    {this.state.error.stack.split('\n').slice(0, 5).join('\n')}
                  </Text>
                </>
              )}
            </View>
          )}

          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => {
              this.setState({ hasError: false, error: null, errorInfo: null });
            }}
          >
            <Text style={styles.retryButtonText}>🔄 Restart App</Text>
          </TouchableOpacity>
        </View>
      );
    }

    return this.props.children;
  }
}

const styles = StyleSheet.create({
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#f8f9fa',
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#dc3545',
    marginBottom: 20,
    textAlign: 'center',
  },
  errorText: {
    fontSize: 16,
    color: '#6c757d',
    marginBottom: 20,
    textAlign: 'center',
  },
  errorDetails: {
    backgroundColor: '#fff',
    padding: 15,
    borderRadius: 8,
    marginBottom: 20,
    width: '100%',
    borderWidth: 1,
    borderColor: '#dee2e6',
  },
  errorLabel: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#495057',
    marginTop: 10,
    marginBottom: 5,
  },
  errorMessage: {
    fontSize: 12,
    color: '#dc3545',
    marginBottom: 10,
    fontFamily: 'monospace',
  },
  errorStack: {
    fontSize: 10,
    color: '#6c757d',
    fontFamily: 'monospace',
  },
  retryButton: {
    backgroundColor: '#007bff',
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});

export default ErrorBoundary;
