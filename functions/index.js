// functions/index.js
// Firebase Cloud Functions entry point (v2 API)

const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onRequest } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const admin = require('firebase-admin');
const { runAgentLoop } = require('./src/agent');

// Initialize Firebase Admin
admin.initializeApp();

// Define the secret
const anthropicApiKey = defineSecret('ANTHROPIC_API_KEY');
const analysisServiceUrl = defineSecret('ANALYSIS_SERVICE_URL');
/**
 * Main chat function - handles conversation with Claude
 */
exports.chat = onCall(
  {
    secrets: [anthropicApiKey, analysisServiceUrl],
    timeoutSeconds: 540,
    memory: '1GiB',
    region: 'us-central1',
  },
  async (request) => {
    // Verify user is authenticated
    if (!request.auth) {
      throw new HttpsError(
        'unauthenticated',
        'Must be logged in to use chat'
      );
    }

    const userId = request.auth.uid;
    const { messages, activeDatasetId } = request.data;

    if (!messages || !Array.isArray(messages)) {
      throw new HttpsError(
        'invalid-argument',
        'Messages array is required'
      );
    }

    try {
      const result = await runAgentLoop(
        messages,
        userId,
        activeDatasetId,
        anthropicApiKey.value()
      );

      return result;
    } catch (error) {
      console.error('Chat error:', error);
      throw new HttpsError(
        'internal',
        error.message || 'An error occurred processing your request'
      );
    }
  }
);

/**
 * Health check endpoint
 */
exports.health = onRequest(
  { region: 'us-central1' },
  (req, res) => {
    res.set('Access-Control-Allow-Origin', '*');
    res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
  }
);

/**
 * Get user's datasets
 */
exports.getUserDatasets = onCall(
  { region: 'us-central1' },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError('unauthenticated', 'Must be logged in');
    }

    const userId = request.auth.uid;
    const db = admin.firestore();

    const snapshot = await db
      .collection('users')
      .doc(userId)
      .collection('datasets')
      .orderBy('createdAt', 'desc')
      .get();

    return snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
      createdAt: doc.data().createdAt?.toDate?.()?.toISOString(),
    }));
  }
);