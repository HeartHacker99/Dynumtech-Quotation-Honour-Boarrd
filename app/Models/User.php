<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Str;
use Laravel\Fortify\TwoFactorAuthenticatable;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable, TwoFactorAuthenticatable;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'presentation_slug',
        'password',
        'is_super_admin',
        'organisation_name',
        'logo_path',
        'profile_photo_path',
        'is_active',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'two_factor_secret',
        'two_factor_recovery_codes',
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_super_admin' => 'boolean',
            'is_active' => 'boolean',
            'two_factor_confirmed_at' => 'datetime',
        ];
    }

    public function templates(): HasMany
    {
        return $this->hasMany(Template::class);
    }

    public function slides(): HasMany
    {
        return $this->hasMany(Slide::class);
    }

    public function quotations(): HasMany
    {
        return $this->hasMany(Quotation::class);
    }

    public function images(): HasMany
    {
        return $this->hasMany(Image::class, 'created_by_user_id');
    }

    protected static function booted(): void
    {
        static::creating(function (self $user): void {
            if (blank($user->presentation_slug)) {
                $user->presentation_slug = static::generatePresentationSlug();
            }
        });
    }

    public function ensurePresentationSlug(): string
    {
        if (filled($this->presentation_slug)) {
            return $this->presentation_slug;
        }

        $this->forceFill([
            'presentation_slug' => static::generatePresentationSlug(),
        ])->save();

        return (string) $this->presentation_slug;
    }

    protected static function generatePresentationSlug(): string
    {
        do {
            $slug = Str::lower((string) Str::ulid());
        } while (static::query()->where('presentation_slug', $slug)->exists());

        return $slug;
    }
}
