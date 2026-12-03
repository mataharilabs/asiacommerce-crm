<?php

use App\Support\QStashSignature;

it('verifies a correctly signed token', function () {
    $body = '{"hello":"world"}';
    $token = QStashSignature::sign('key_current', $body);

    expect(QStashSignature::verify($token, $body, ['key_current', 'key_next']))->toBeTrue();
});

it('verifies against the next (rotated) signing key', function () {
    $body = '{"a":1}';
    $token = QStashSignature::sign('key_next', $body);

    expect(QStashSignature::verify($token, $body, ['key_current', 'key_next']))->toBeTrue();
});

it('rejects a token signed with an unknown key', function () {
    $body = '{"a":1}';
    $token = QStashSignature::sign('attacker_key', $body);

    expect(QStashSignature::verify($token, $body, ['key_current', 'key_next']))->toBeFalse();
});

it('rejects when the body does not match the signed hash', function () {
    $token = QStashSignature::sign('key_current', '{"original":true}');

    expect(QStashSignature::verify($token, '{"tampered":true}', ['key_current']))->toBeFalse();
});

it('rejects an expired token', function () {
    $body = '{}';
    $token = QStashSignature::sign('key_current', $body, ['exp' => time() - 3600]);

    expect(QStashSignature::verify($token, $body, ['key_current']))->toBeFalse();
});

it('rejects a malformed token', function () {
    expect(QStashSignature::verify('not-a-jwt', '{}', ['key_current']))->toBeFalse();
});
