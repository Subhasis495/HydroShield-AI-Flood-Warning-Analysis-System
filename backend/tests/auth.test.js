const test = require('node:test');
const assert = require('node:assert');
const http = require('http');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const connectDB = require('../src/config/db');
const { User } = require('../src/models');
const { cloudinary } = require('../src/services/cloudinaryService');
const app = require('../src/server');

let server;
let baseUrl;
const testEmail = `test_auth_${Date.now()}@hydroshield.test`;

test.before(async () => {
  await connectDB();
  await new Promise((resolve) => {
    server = http.createServer(app);
    server.listen(0, () => {
      const port = server.address().port;
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });
});

test.after(async () => {
  await User.deleteOne({ email: testEmail });
  if (server) {
    server.close();
  }
  await mongoose.connection.close();
});

test('Full Auth + Profile + Password Change + Refresh + Logout flow', async () => {
  // 1. Register
  const regRes = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Test Operator',
      email: testEmail,
      password: 'Password@123'
    })
  });
  assert.strictEqual(regRes.status, 201);
  const regData = await regRes.json();
  assert.strictEqual(regData.success, true);
  assert.strictEqual(regData.requiresOtp, true);

  // 2. Inject known OTP hash for test verification
  const testOtp = '123456';
  await User.updateOne(
    { email: testEmail },
    { $set: { otpHash: await bcrypt.hash(testOtp, 10), otpExpiresAt: new Date(Date.now() + 60000) } }
  );

  // 3. Verify OTP -> receives JWT + HttpOnly refresh cookie
  const verifyRes = await fetch(`${baseUrl}/api/auth/verify-signup-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: testEmail, otp: testOtp })
  });
  assert.strictEqual(verifyRes.status, 200);
  const verifyData = await verifyRes.json();
  assert.strictEqual(verifyData.success, true);
  assert.ok(verifyData.token);
  assert.strictEqual(verifyData.userData.isEmailVerified, true);
  assert.strictEqual(verifyData.userData.role, 'user');
  assert.strictEqual(verifyData.userData.state, 'West Bengal');
  assert.strictEqual(verifyData.userData.password, undefined);

  // 4. Protected /api/auth/me without token -> 401
  const unauthRes = await fetch(`${baseUrl}/api/auth/me`);
  assert.strictEqual(unauthRes.status, 401);

  // 5. Protected /api/auth/me with Bearer token -> 200
  const meRes = await fetch(`${baseUrl}/api/auth/me`, {
    headers: { Authorization: `Bearer ${verifyData.token}` }
  });
  assert.strictEqual(meRes.status, 200);
  const meData = await meRes.json();
  assert.strictEqual(meData.user.email, testEmail);

  // 6. GET /api/users/profile -> 200
  const getProfRes = await fetch(`${baseUrl}/api/users/profile`, {
    headers: { Authorization: `Bearer ${verifyData.token}` }
  });
  assert.strictEqual(getProfRes.status, 200);

  // 7. PUT /api/users/profile -> updates profile, ignores role/isEmailVerified escalation
  const putProfRes = await fetch(`${baseUrl}/api/users/profile`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${verifyData.token}`
    },
    body: JSON.stringify({
      fullName: 'Updated Hydrologist',
      district: 'Paschim Medinipur',
      preferredLanguage: 'Bengali',
      role: 'admin',
      isEmailVerified: false,
      notificationPreferences: { emailAlerts: true, inAppAlerts: false }
    })
  });
  assert.strictEqual(putProfRes.status, 200);
  const putProfData = await putProfRes.json();
  assert.strictEqual(putProfData.user.fullName, 'Updated Hydrologist');
  assert.strictEqual(putProfData.user.district, 'Paschim Medinipur');
  assert.strictEqual(putProfData.user.preferredLanguage, 'Bengali');
  assert.strictEqual(putProfData.user.role, 'user'); // Must remain 'user'
  assert.strictEqual(putProfData.user.isEmailVerified, true); // Must remain true

  // 7a. GET /api/alerts/in-app respects notificationPreferences.inAppAlerts
  const unauthAlertRes = await fetch(`${baseUrl}/api/alerts/in-app`);
  assert.strictEqual(unauthAlertRes.status, 401);

  const disabledAlertRes = await fetch(`${baseUrl}/api/alerts/in-app`, {
    headers: { Authorization: `Bearer ${verifyData.token}` }
  });
  assert.strictEqual(disabledAlertRes.status, 200);
  const disabledAlertData = await disabledAlertRes.json();
  assert.strictEqual(disabledAlertData.enabled, false);
  assert.deepStrictEqual(disabledAlertData.alerts, []);

  // Re-enable inAppAlerts -> enabled: true
  const enableAlertPrefRes = await fetch(`${baseUrl}/api/users/profile`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${verifyData.token}`
    },
    body: JSON.stringify({ notificationPreferences: { emailAlerts: true, inAppAlerts: true } })
  });
  assert.strictEqual(enableAlertPrefRes.status, 200);

  const enabledAlertRes = await fetch(`${baseUrl}/api/alerts/in-app`, {
    headers: { Authorization: `Bearer ${verifyData.token}` }
  });
  assert.strictEqual(enabledAlertRes.status, 200);
  const enabledAlertData = await enabledAlertRes.json();
  assert.strictEqual(enabledAlertData.enabled, true);
  assert.ok(Array.isArray(enabledAlertData.alerts));

  // 7b. PUT /api/users/profile with base64 image -> uploads via Cloudinary & stores Cloudinary data strings
  const origUpload = cloudinary.uploader.upload;
  const origDestroy = cloudinary.uploader.destroy;
  cloudinary.uploader.upload = async (_uri, opts) => ({
    public_id: `${opts.folder}/${opts.public_id}`,
    asset_id: 'mock_asset_id_123',
    secure_url: `https://res.cloudinary.com/demo/image/upload/v1/${opts.folder}/${opts.public_id}.png`,
    url: `http://res.cloudinary.com/demo/image/upload/v1/${opts.folder}/${opts.public_id}.png`,
    format: 'png',
    resource_type: 'image',
    version: 1700000000,
    signature: 'mock_sig_abc',
    original_filename: 'avatar',
    created_at: '2026-12-14T00:00:00Z'
  });
  cloudinary.uploader.destroy = async () => ({ result: 'ok' });

  try {
    const imgRes = await fetch(`${baseUrl}/api/users/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${verifyData.token}`
      },
      body: JSON.stringify({
        profileImage: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
      })
    });
    assert.strictEqual(imgRes.status, 200);
    const imgData = await imgRes.json();
    assert.ok(imgData.user.profileImage.startsWith('https://res.cloudinary.com/'));
    assert.ok(imgData.user.profileImagePublicId.startsWith('hydroshield/avatars/user_'));
    assert.strictEqual(imgData.user.profileImageCloudinary.asset_id, 'mock_asset_id_123');
    assert.strictEqual(imgData.user.profileImageCloudinary.format, 'png');
    assert.strictEqual(imgData.user.profileImageCloudinary.secure_url, imgData.user.profileImage);

    // Clear profile image
    const clearImgRes = await fetch(`${baseUrl}/api/users/profile`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${verifyData.token}`
      },
      body: JSON.stringify({ profileImage: '' })
    });
    assert.strictEqual(clearImgRes.status, 200);
    const clearImgData = await clearImgRes.json();
    assert.strictEqual(clearImgData.user.profileImage, '');
    assert.strictEqual(clearImgData.user.profileImagePublicId, '');
  } finally {
    cloudinary.uploader.upload = origUpload;
    cloudinary.uploader.destroy = origDestroy;
  }

  // 8. PATCH /api/users/change-password -> 200
  const pwdRes = await fetch(`${baseUrl}/api/users/change-password`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${verifyData.token}`
    },
    body: JSON.stringify({
      currentPassword: 'Password@123',
      newPassword: 'NewPassword@456'
    })
  });
  assert.strictEqual(pwdRes.status, 200);

  // 9. Login with new password -> 200
  const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: testEmail, password: 'NewPassword@456' })
  });
  assert.strictEqual(loginRes.status, 200);
  const loginData = await loginRes.json();
  assert.ok(loginData.token);

  // 10. Logout -> 200
  const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${loginData.token}` }
  });
  assert.strictEqual(logoutRes.status, 200);

  // 11. Delete profile -> 200
  const delRes = await fetch(`${baseUrl}/api/users/profile`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${loginData.token}` }
  });
  assert.strictEqual(delRes.status, 200);
});
