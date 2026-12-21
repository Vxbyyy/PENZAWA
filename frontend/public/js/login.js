
document.addEventListener('DOMContentLoaded', () => {
    // =========================================
    // FITUR TAMPILKAN / SEMBUNYIKAN KATA SANDI
    // =========================================

    const passwordInput = document.getElementById('password');
    const togglePassword = document.getElementById('toggle-password');
    const passwordVisibility = document.getElementById('password-visibility');

    if (passwordInput && togglePassword) {
        togglePassword.addEventListener('click', () => {
            const isHidden = passwordInput.type === 'password';

            // Ubah tipe input
            passwordInput.type = isHidden ? 'text' : 'password';

            // Perbarui status tombol
            togglePassword.setAttribute('aria-pressed', String(isHidden));

            // Perbarui label aksesibilitas
            togglePassword.setAttribute(
                'aria-label',
                isHidden ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'
            );

            // Perbarui informasi untuk pembaca layar
            if (passwordVisibility) {
                passwordVisibility.textContent = isHidden
                    ? 'Kata sandi ditampilkan'
                    : 'Kata sandi disembunyikan';
            }
        });
    }

    // =========================================
    // FITUR LUPA KATA SANDI
    // =========================================

    const forgotPassword = document.getElementById('forgot-password');
    const passwordHelp = document.getElementById('password-help');

    if (forgotPassword && passwordHelp) {
        forgotPassword.addEventListener('click', () => {
            const isExpanded =
                forgotPassword.getAttribute('aria-expanded') === 'true';

            passwordHelp.hidden = isExpanded;

            forgotPassword.setAttribute(
                'aria-expanded',
                String(!isExpanded)
            );

            forgotPassword.textContent = isExpanded
                ? 'Lupa kata sandi?'
                : 'Tutup bantuan';
        });
    }
});
