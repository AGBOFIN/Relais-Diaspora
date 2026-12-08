<?php

use App\Shared\Support\Privacy;

test('maskEmail masque l\'local-part comme les mocks', function () {
    expect(Privacy::maskEmail('client@demo.test'))->toBe('c***@demo.test')
        ->and(Privacy::maskEmail('a@b.co'))->toBe('a***@b.co');
});
