#!/usr/bin/env node
/**
 * Helper script to generate signature for timer requests
 * Usage: node generate-signature.js "end=2025-12-31T23:59:59Z&bg=ffffff&color=000000"
 * 
 * Or set SECRET_KEY environment variable:
 * SECRET_KEY=your-secret-key node generate-signature.js "end=2025-12-31T23:59:59Z&bg=ffffff&color=000000"
 */

import crypto from 'node:crypto';

// Get secret key from environment or use default for testing
const SECRET_KEY = process.env.SECRET_KEY;
if (!SECRET_KEY) {
    console.error('ERROR: SECRET_KEY environment variable is required');
    process.exit(1);
}

// Get parameters from command line
const paramsString = process.argv[2] || '';

if (!paramsString) {
	console.error('Usage: node generate-signature.js "param1=value1&param2=value2"');
	console.error('Example: node generate-signature.js "end=2025-12-31T23:59:59Z&bg=ffffff&color=000000"');
	process.exit(1);
}

// Parse parameters
const params = new URLSearchParams(paramsString);

// Sort parameters for consistent signature
const sortedParams = Array.from(params.entries())
	.sort(([a], [b]) => a.localeCompare(b))
	.map(([key, value]) => `${key}=${value}`)
	.join('&');

// Calculate HMAC-SHA256 signature
const signature = crypto
	.createHmac('sha256', SECRET_KEY)
	.update(sortedParams)
	.digest('hex');

console.log('Parameters:', sortedParams);
console.log('Signature:', signature);
console.log('\nFull URL:');
console.log(`/timer?${paramsString}&sig=${signature}`);


