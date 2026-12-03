<?php

namespace App\Support;

/**
 * Verifies (and, for tests, creates) the JWT that QStash puts in the
 * `Upstash-Signature` header. QStash signs an HS256 JWS whose payload carries a
 * base64 SHA-256 hash of the request body plus iss/sub/exp/nbf claims.
 *
 * @see https://upstash.com/docs/qstash/features/security
 */
class QStashSignature
{
    /**
     * @param  list<string|null>  $signingKeys  current + next signing keys
     */
    public static function verify(string $token, string $body, array $signingKeys, ?int $now = null): bool
    {
        $now ??= time();

        $parts = explode('.', $token);
        if (count($parts) !== 3) {
            return false;
        }
        [$encodedHeader, $encodedPayload, $encodedSignature] = $parts;

        $signingInput = $encodedHeader.'.'.$encodedPayload;

        $matched = false;
        foreach ($signingKeys as $key) {
            if ($key === null || $key === '') {
                continue;
            }
            $expected = hash_hmac('sha256', $signingInput, $key, true);
            $actual = self::base64UrlDecode($encodedSignature);
            if ($actual !== false && hash_equals($expected, $actual)) {
                $matched = true;
                break;
            }
        }

        if (! $matched) {
            return false;
        }

        $payload = json_decode((string) self::base64UrlDecode($encodedPayload), true);
        if (! is_array($payload)) {
            return false;
        }

        // Time window (allow small clock skew).
        if (isset($payload['exp']) && $now > ((int) $payload['exp'] + 5)) {
            return false;
        }
        if (isset($payload['nbf']) && $now < ((int) $payload['nbf'] - 5)) {
            return false;
        }

        // Body integrity: the `body` claim is base64(sha256(raw body)).
        if (isset($payload['body'])) {
            $expectedBody = base64_encode(hash('sha256', $body, true));
            if (! hash_equals($expectedBody, (string) $payload['body'])) {
                return false;
            }
        }

        return true;
    }

    /**
     * Build a valid signature token. Used by tests to emulate QStash.
     *
     * @param  array<string, mixed>  $claims
     */
    public static function sign(string $signingKey, string $body, array $claims = []): string
    {
        $header = self::base64UrlEncode((string) json_encode(['alg' => 'HS256', 'typ' => 'JWT']));

        $claims = array_merge([
            'iss' => 'Upstash',
            'iat' => time(),
            'nbf' => time(),
            'exp' => time() + 300,
            'body' => base64_encode(hash('sha256', $body, true)),
        ], $claims);

        $payload = self::base64UrlEncode((string) json_encode($claims));
        $signature = self::base64UrlEncode(hash_hmac('sha256', $header.'.'.$payload, $signingKey, true));

        return $header.'.'.$payload.'.'.$signature;
    }

    private static function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }

    /**
     * @return string|false
     */
    private static function base64UrlDecode(string $data): string|false
    {
        return base64_decode(strtr($data, '-_', '+/'), true);
    }
}
