<?php

return [

    'paths' => [
        resource_path('views'),
    ],

    // On Vercel this is set to /tmp (read-only FS everywhere else).
    'compiled' => env(
        'VIEW_COMPILED_PATH',
        realpath(storage_path('framework/views'))
    ),

];
