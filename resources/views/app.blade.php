<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}"  @class(['dark' => ($appearance ?? 'system') == 'dark'])>
    <head>
        @php
            $appName = config('app.name', 'Quote Client Boards');
            $currentUrl = url()->current();
            $seoTitle = trim(($page['props']['meta']['title'] ?? '') ?: $appName);
            $seoDescription = trim(($page['props']['meta']['description'] ?? '') ?: 'Quote Client Boards is a management platform for designing, organizing, and publishing digital honour board content with templates, slides, shared assets, and a built-in editor workflow.');
            $seoKeywords = trim(($page['props']['meta']['keywords'] ?? '') ?: 'Quote Client boards, honour boards, digital signage, slide management, template management, school display system, fabric.js editor, content publishing');
            $seoImage = $page['props']['meta']['image'] ?? asset('assets/android-chrome-512x512.png');
            $seoImageAlt = trim(($page['props']['meta']['image_alt'] ?? '') ?: "{$appName} app icon");
            $robots = trim(($page['props']['meta']['robots'] ?? '') ?: 'noindex, nofollow, noarchive, nosnippet');
            $themeColor = ($appearance ?? 'system') === 'dark' ? '#0c1a17' : '#50c299';
        @endphp

        <meta charset="utf-8">
        <meta
            name="viewport"
            content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content"
        >
        <meta name="mobile-web-app-capable" content="yes">
        <meta name="apple-mobile-web-app-capable" content="yes">
        <meta name="csrf-token" content="{{ csrf_token() }}">
        <meta name="application-name" content="{{ $appName }}">
        <meta name="apple-mobile-web-app-title" content="{{ $appName }}">
        <meta name="description" content="{{ $seoDescription }}">
        <meta name="keywords" content="{{ $seoKeywords }}">
        <meta name="author" content="{{ $appName }}">
        <meta name="robots" content="{{ $robots }}">
        <meta name="googlebot" content="{{ $robots }}">
        <meta name="theme-color" content="{{ $themeColor }}">
        <meta name="color-scheme" content="light dark">
        <meta name="format-detection" content="telephone=no, address=no, email=no">
        <meta name="referrer" content="strict-origin-when-cross-origin">

        <link rel="canonical" href="{{ $currentUrl }}">
        <link rel="manifest" href="{{ asset('assets/site.webmanifest') }}">
        <link rel="icon" type="image/x-icon" href="{{ asset('assets/favicon.ico') }}">
        <link rel="icon" type="image/png" sizes="16x16" href="{{ asset('assets/favicon-16x16.png') }}">
        <link rel="icon" type="image/png" sizes="32x32" href="{{ asset('assets/favicon-32x32.png') }}">
        <link rel="apple-touch-icon" sizes="180x180" href="{{ asset('assets/apple-touch-icon.png') }}">

        <meta property="og:type" content="website">
        <meta property="og:site_name" content="{{ $appName }}">
        <meta property="og:locale" content="{{ str_replace('_', '-', app()->getLocale()) }}">
        <meta property="og:title" content="{{ $seoTitle }}">
        <meta property="og:description" content="{{ $seoDescription }}">
        <meta property="og:url" content="{{ $currentUrl }}">
        <meta property="og:image" content="{{ $seoImage }}">
        <meta property="og:image:alt" content="{{ $seoImageAlt }}">

        <meta name="twitter:card" content="summary_large_image">
        <meta name="twitter:title" content="{{ $seoTitle }}">
        <meta name="twitter:description" content="{{ $seoDescription }}">
        <meta name="twitter:image" content="{{ $seoImage }}">
        <meta name="twitter:image:alt" content="{{ $seoImageAlt }}">

        {{-- Inline script to detect system dark mode preference and apply it immediately --}}
        <script>
            (function() {
                const appearance = '{{ $appearance ?? "system" }}';

                if (appearance === 'system') {
                    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

                    if (prefersDark) {
                        document.documentElement.classList.add('dark');
                    }
                }
            })();
        </script>

        {{-- Inline style to set the HTML background color based on our theme in app.css --}}
        <style>
            html {
                background-color: oklch(1 0 0);
            }

            html.dark {
                background-color: oklch(0.145 0 0);
            }
        </style>

        <title inertia>{{ config('app.name', 'Laravel') }}</title>

        <link rel="preconnect" href="https://fonts.bunny.net">
        <link href="https://fonts.bunny.net/css?family=instrument-sans:400,500,600" rel="stylesheet" />

        @vite(['resources/js/app.ts', "resources/js/pages/{$page['component']}.vue"])
        @inertiaHead
    </head>
    <body class="font-sans antialiased">
        @inertia
    </body>
</html>
