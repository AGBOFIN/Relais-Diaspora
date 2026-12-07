<?php

namespace App\Modules\Payment\Domain\Services;

use App\Modules\Payment\Infrastructure\Models\Payment;

/**
 * Génère un reçu PDF minimaliste mais VALIDE (PDF 1.4) pour un
 * paiement clôturé — aucune dépendance externe : on assemble le
 * document à la main (catalogue → pages → flux de contenu → xref).
 */
final class ReceiptPdf
{
    /** @return string contenu binaire du PDF */
    public function render(Payment $payment): string
    {
        $mission = $payment->mission;
        $lines = [
            'RELAIS DIASPORA — Recu de paiement',
            'Reference : '.$payment->reference,
            'Mission   : '.$mission->title,
            'Montant   : '.number_format($payment->amount_xof, 0, ',', ' ').' FCFA',
            'Etat      : cloture',
            'Date      : '.$payment->created_at?->format('d/m/Y H:i'),
        ];

        // Flux de contenu : texte simple en Helvetica 12.
        $stream = "BT /F1 14 Tf 50 780 Td (RELAIS DIASPORA) Tj ET\n";
        $stream .= "BT /F1 12 Tf 50 745 Td (Recu de paiement) Tj ET\n";
        $y = 710;
        foreach ($lines as $line) {
            $stream .= 'BT /F1 11 Tf 50 '.$y.' Td ('.self::escape($line).') Tj ET'."\n";
            $y -= 22;
        }

        $objects = [
            '<< /Type /Catalog /Pages 2 0 R >>',
            '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
            '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
            '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
            '<< /Length '.strlen($stream)." >>\nstream\n".$stream.'endstream',
        ];

        $pdf = "%PDF-1.4\n";
        $offsets = [];
        foreach ($objects as $i => $body) {
            $offsets[] = strlen($pdf);
            $pdf .= ($i + 1)." 0 obj\n".$body."\nendobj\n";
        }

        $xref = strlen($pdf);
        $pdf .= "xref\n0 ".(count($objects) + 1)."\n";
        $pdf .= "0000000000 65535 f \n";
        foreach ($offsets as $offset) {
            $pdf .= str_pad((string) $offset, 10, '0', STR_PAD_LEFT)." 00000 n \n";
        }
        $pdf .= "trailer\n<< /Size ".(count($objects) + 1)." /Root 1 0 R >>\n";
        $pdf .= "startxref\n".$xref."\n%%EOF";

        return $pdf;
    }

    /** Échappe les parenthèses pour le flux PDF. */
    private static function escape(string $text): string
    {
        return str_replace(['\\', '(', ')'], ['\\\\', '\\(', '\\)'], $text);
    }
}
