<?php

namespace App\Shared\Support;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Accès aux paramètres `settings` (clé/valeur) : seuils de litige,
 * récidive de détection… Mis en cache 5 min, `set()` invalide.
 */
final class Settings
{
    private const TTL = 300;

    /** Valeur brute (string) ou $default si absente. */
    public static function get(string $key, ?string $default = null): ?string
    {
        $value = Cache::remember("settings:{$key}", self::TTL, function () use ($key) {
            return DB::table('settings')->where('key', $key)->value('value');
        });

        return $value ?? $default;
    }

    /** Valeur entière (seuils, délais en heures/jours). */
    public static function getInt(string $key, int $default): int
    {
        return (int) (self::get($key) ?? $default);
    }

    /** Écrit (ou met à jour) un paramètre et invalide le cache. */
    public static function set(string $key, string $value): void
    {
        DB::table('settings')->updateOrInsert(
            ['key' => $key],
            ['value' => $value, 'updated_at' => now(), 'created_at' => now()],
        );
        Cache::forget("settings:{$key}");
    }
}
