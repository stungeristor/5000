// Updated JS without inline styles
document.addEventListener('DOMContentLoaded', () => {
    let popupContainer = null;

    // Create and insert menu button with hamburger spans
    const menuBtn = document.createElement('button');
    menuBtn.className = 'menu-btn';
    menuBtn.innerHTML = '<span></span><span></span><span></span>';
    document.body.appendChild(menuBtn);

    // Click handler
    menuBtn.addEventListener('click', async () => {
        menuBtn.classList.toggle('clicked');

        if (popupContainer) {
            popupContainer.remove();
            popupContainer = null;
            return;
        }

        try {
            const response = await fetch('./index.html');
            if (!response.ok) throw new Error('Failed to load page');
            
            const htmlContent = await response.text();

            popupContainer = document.createElement('div');
            popupContainer.className = 'menu-popup';
            popupContainer.innerHTML = htmlContent;
            document.body.appendChild(popupContainer);
        } catch (error) {
            console.error('Error loading popup:', error);
            menuBtn.classList.remove('clicked');
        }
    });
});