// ===================================
// Navigation Toggle
// ===================================

document.addEventListener('DOMContentLoaded', function() {
    const navToggle = document.getElementById('navToggle');
    const navMenu = document.querySelector('.nav-menu');
    
    if (navToggle && navMenu) {
        navToggle.addEventListener('click', function() {
            navMenu.classList.toggle('active');
        });
        
        // Close menu when clicking outside
        document.addEventListener('click', function(event) {
            if (!navToggle.contains(event.target) && !navMenu.contains(event.target)) {
                navMenu.classList.remove('active');
            }
        });
        
        // Close menu when clicking on a link
        const navLinks = navMenu.querySelectorAll('a');
        navLinks.forEach(link => {
            link.addEventListener('click', function() {
                navMenu.classList.remove('active');
            });
        });
    }
});

// ===================================
// Smooth Scrolling
// ===================================

document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute('href'));
        
        if (target) {
            const navHeight = document.querySelector('.navbar').offsetHeight;
            const targetPosition = target.offsetTop - navHeight - 20;
            
            window.scrollTo({
                top: targetPosition,
                behavior: 'smooth'
            });
        }
    });
});

// ===================================
// Active Navigation Link
// ===================================

window.addEventListener('scroll', function() {
    const sections = document.querySelectorAll('.section');
    const navLinks = document.querySelectorAll('.nav-menu a');
    
    let current = '';
    
    sections.forEach(section => {
        const sectionTop = section.offsetTop;
        const sectionHeight = section.clientHeight;
        
        if (pageYOffset >= (sectionTop - 200)) {
            current = section.getAttribute('id');
        }
    });
    
    navLinks.forEach(link => {
        link.classList.remove('active');
        if (link.getAttribute('href') === '#' + current) {
            link.classList.add('active');
        }
    });
});

// ===================================
// Scroll Animations
// ===================================

const observerOptions = {
    root: null,
    rootMargin: '0px',
    threshold: 0.1
};

const observer = new IntersectionObserver(function(entries) {
    entries.forEach(entry => {
        if (entry.isIntersecting) {
            entry.target.style.animation = 'fadeIn 0.6s ease forwards';
            observer.unobserve(entry.target);
        }
    });
}, observerOptions);

// Observe cards
document.querySelectorAll('.card').forEach(card => {
    card.style.opacity = '0';
    observer.observe(card);
});

// ===================================
// Code Block Copy Functionality
// ===================================

document.querySelectorAll('.code-block').forEach(block => {
    const copyButton = document.createElement('button');
    copyButton.className = 'copy-button';
    copyButton.innerHTML = '<i class="fas fa-copy"></i> نسخ';
    copyButton.style.cssText = `
        position: absolute;
        top: 10px;
        left: 10px;
        background: rgba(255, 255, 255, 0.1);
        color: white;
        border: 1px solid rgba(255, 255, 255, 0.2);
        padding: 8px 16px;
        border-radius: 6px;
        cursor: pointer;
        font-size: 0.85rem;
        transition: all 0.3s ease;
        backdrop-filter: blur(10px);
    `;
    
    // Make code-block relative positioned
    block.style.position = 'relative';
    block.appendChild(copyButton);
    
    copyButton.addEventListener('mouseover', function() {
        this.style.background = 'rgba(255, 255, 255, 0.2)';
    });
    
    copyButton.addEventListener('mouseout', function() {
        this.style.background = 'rgba(255, 255, 255, 0.1)';
    });
    
    copyButton.addEventListener('click', function() {
        const code = block.querySelector('code').textContent;
        
        navigator.clipboard.writeText(code).then(() => {
            copyButton.innerHTML = '<i class="fas fa-check"></i> تم النسخ!';
            copyButton.style.background = 'rgba(16, 185, 129, 0.3)';
            
            setTimeout(() => {
                copyButton.innerHTML = '<i class="fas fa-copy"></i> نسخ';
                copyButton.style.background = 'rgba(255, 255, 255, 0.1)';
            }, 2000);
        }).catch(err => {
            console.error('Failed to copy:', err);
            copyButton.innerHTML = '<i class="fas fa-times"></i> فشل!';
            copyButton.style.background = 'rgba(239, 68, 68, 0.3)';
            
            setTimeout(() => {
                copyButton.innerHTML = '<i class="fas fa-copy"></i> نسخ';
                copyButton.style.background = 'rgba(255, 255, 255, 0.1)';
            }, 2000);
        });
    });
});

// ===================================
// Dark Mode Toggle (Optional)
// ===================================

function createDarkModeToggle() {
    const toggle = document.createElement('button');
    toggle.id = 'darkModeToggle';
    toggle.innerHTML = '<i class="fas fa-moon"></i>';
    toggle.style.cssText = `
        position: fixed;
        bottom: 30px;
        left: 30px;
        width: 60px;
        height: 60px;
        border-radius: 50%;
        background: linear-gradient(135deg, #2563eb, #7c3aed);
        color: white;
        border: none;
        cursor: pointer;
        font-size: 1.5rem;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
        z-index: 999;
        transition: transform 0.3s ease, box-shadow 0.3s ease;
    `;
    
    document.body.appendChild(toggle);
    
    toggle.addEventListener('mouseover', function() {
        this.style.transform = 'scale(1.1)';
        this.style.boxShadow = '0 6px 12px rgba(0, 0, 0, 0.15)';
    });
    
    toggle.addEventListener('mouseout', function() {
        this.style.transform = 'scale(1)';
        this.style.boxShadow = '0 4px 6px rgba(0, 0, 0, 0.1)';
    });
    
    // Load saved preference
    if (localStorage.getItem('darkMode') === 'enabled') {
        document.body.classList.add('dark-mode');
        toggle.innerHTML = '<i class="fas fa-sun"></i>';
    }
    
    toggle.addEventListener('click', function() {
        document.body.classList.toggle('dark-mode');
        
        if (document.body.classList.contains('dark-mode')) {
            toggle.innerHTML = '<i class="fas fa-sun"></i>';
            localStorage.setItem('darkMode', 'enabled');
        } else {
            toggle.innerHTML = '<i class="fas fa-moon"></i>';
            localStorage.setItem('darkMode', 'disabled');
        }
    });
}

// Uncomment to enable dark mode
// createDarkModeToggle();

// ===================================
// Scroll to Top Button
// ===================================

function createScrollToTopButton() {
    const button = document.createElement('button');
    button.id = 'scrollToTop';
    button.innerHTML = '<i class="fas fa-arrow-up"></i>';
    button.style.cssText = `
        position: fixed;
        bottom: 30px;
        right: 30px;
        width: 60px;
        height: 60px;
        border-radius: 50%;
        background: linear-gradient(135deg, #2563eb, #7c3aed);
        color: white;
        border: none;
        cursor: pointer;
        font-size: 1.5rem;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
        z-index: 999;
        opacity: 0;
        visibility: hidden;
        transition: all 0.3s ease;
    `;
    
    document.body.appendChild(button);
    
    window.addEventListener('scroll', function() {
        if (window.pageYOffset > 300) {
            button.style.opacity = '1';
            button.style.visibility = 'visible';
        } else {
            button.style.opacity = '0';
            button.style.visibility = 'hidden';
        }
    });
    
    button.addEventListener('click', function() {
        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    });
    
    button.addEventListener('mouseover', function() {
        this.style.transform = 'scale(1.1)';
        this.style.boxShadow = '0 6px 12px rgba(0, 0, 0, 0.15)';
    });
    
    button.addEventListener('mouseout', function() {
        this.style.transform = 'scale(1)';
        this.style.boxShadow = '0 4px 6px rgba(0, 0, 0, 0.1)';
    });
}

createScrollToTopButton();

// ===================================
// Search Functionality (Optional)
// ===================================

function createSearchBar() {
    const searchContainer = document.createElement('div');
    searchContainer.style.cssText = `
        position: fixed;
        top: 80px;
        right: 20px;
        z-index: 998;
    `;
    
    const searchInput = document.createElement('input');
    searchInput.type = 'text';
    searchInput.placeholder = 'ابحث في الدليل...';
    searchInput.style.cssText = `
        padding: 12px 20px;
        border: 2px solid #e2e8f0;
        border-radius: 25px;
        font-size: 1rem;
        width: 300px;
        outline: none;
        transition: all 0.3s ease;
        background: white;
        box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
    `;
    
    searchContainer.appendChild(searchInput);
    document.body.appendChild(searchContainer);
    
    searchInput.addEventListener('focus', function() {
        this.style.borderColor = '#2563eb';
        this.style.boxShadow = '0 4px 8px rgba(0, 0, 0, 0.15)';
    });
    
    searchInput.addEventListener('blur', function() {
        this.style.borderColor = '#e2e8f0';
        this.style.boxShadow = '0 2px 4px rgba(0, 0, 0, 0.1)';
    });
    
    searchInput.addEventListener('input', function(e) {
        const searchTerm = e.target.value.toLowerCase();
        const cards = document.querySelectorAll('.card');
        
        cards.forEach(card => {
            const text = card.textContent.toLowerCase();
            if (text.includes(searchTerm)) {
                card.style.display = 'block';
                card.style.animation = 'fadeIn 0.3s ease';
            } else {
                card.style.display = 'none';
            }
        });
        
        // If search is empty, show all
        if (searchTerm === '') {
            cards.forEach(card => {
                card.style.display = 'block';
            });
        }
    });
}

// Uncomment to enable search
// createSearchBar();

// ===================================
// Print Functionality
// ===================================

function createPrintButton() {
    const button = document.createElement('button');
    button.innerHTML = '<i class="fas fa-print"></i> طباعة';
    button.style.cssText = `
        position: fixed;
        top: 80px;
        left: 20px;
        padding: 12px 24px;
        background: linear-gradient(135deg, #2563eb, #7c3aed);
        color: white;
        border: none;
        border-radius: 8px;
        cursor: pointer;
        font-size: 1rem;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
        z-index: 998;
        transition: all 0.3s ease;
    `;
    
    document.body.appendChild(button);
    
    button.addEventListener('click', function() {
        window.print();
    });
    
    button.addEventListener('mouseover', function() {
        this.style.transform = 'translateY(-2px)';
        this.style.boxShadow = '0 6px 12px rgba(0, 0, 0, 0.15)';
    });
    
    button.addEventListener('mouseout', function() {
        this.style.transform = 'translateY(0)';
        this.style.boxShadow = '0 4px 6px rgba(0, 0, 0, 0.1)';
    });
}

// Uncomment to enable print button
// createPrintButton();

// ===================================
// Progress Bar
// ===================================

function createProgressBar() {
    const progressBar = document.createElement('div');
    progressBar.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 0;
        height: 4px;
        background: linear-gradient(90deg, #2563eb, #7c3aed, #f59e0b);
        z-index: 9999;
        transition: width 0.1s ease;
    `;
    
    document.body.appendChild(progressBar);
    
    window.addEventListener('scroll', function() {
        const winScroll = document.body.scrollTop || document.documentElement.scrollTop;
        const height = document.documentElement.scrollHeight - document.documentElement.clientHeight;
        const scrolled = (winScroll / height) * 100;
        progressBar.style.width = scrolled + '%';
    });
}

createProgressBar();

// ===================================
// Table of Contents Generator
// ===================================

function generateTableOfContents() {
    const sections = document.querySelectorAll('.section');
    const tocContainer = document.createElement('div');
    tocContainer.id = 'tableOfContents';
    tocContainer.style.cssText = `
        position: fixed;
        right: 20px;
        top: 50%;
        transform: translateY(-50%);
        background: white;
        padding: 20px;
        border-radius: 12px;
        box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
        max-width: 200px;
        z-index: 997;
        display: none;
    `;
    
    const tocTitle = document.createElement('h4');
    tocTitle.textContent = 'المحتويات';
    tocTitle.style.cssText = `
        margin-bottom: 15px;
        color: #2563eb;
        font-size: 1rem;
    `;
    tocContainer.appendChild(tocTitle);
    
    const tocList = document.createElement('ul');
    tocList.style.cssText = `
        list-style: none;
        padding: 0;
    `;
    
    sections.forEach((section, index) => {
        const sectionId = section.getAttribute('id');
        const sectionTitle = section.querySelector('.section-title');
        
        if (sectionId && sectionTitle) {
            const listItem = document.createElement('li');
            listItem.style.cssText = `
                margin-bottom: 8px;
            `;
            
            const link = document.createElement('a');
            link.href = '#' + sectionId;
            link.textContent = sectionTitle.textContent.trim();
            link.style.cssText = `
                text-decoration: none;
                color: #64748b;
                font-size: 0.85rem;
                transition: color 0.3s ease;
            `;
            
            link.addEventListener('mouseover', function() {
                this.style.color = '#2563eb';
            });
            
            link.addEventListener('mouseout', function() {
                this.style.color = '#64748b';
            });
            
            listItem.appendChild(link);
            tocList.appendChild(listItem);
        }
    });
    
    tocContainer.appendChild(tocList);
    document.body.appendChild(tocContainer);
    
    // Show/hide based on screen size
    function checkScreenSize() {
        if (window.innerWidth > 1400) {
            tocContainer.style.display = 'block';
        } else {
            tocContainer.style.display = 'none';
        }
    }
    
    checkScreenSize();
    window.addEventListener('resize', checkScreenSize);
}

// Uncomment to enable TOC
// generateTableOfContents();

// ===================================
// Statistics Counter Animation
// ===================================

function animateCounters() {
    const counters = document.querySelectorAll('.stat-item span');
    
    counters.forEach(counter => {
        const text = counter.textContent;
        const match = text.match(/(\d+)/);
        
        if (match) {
            const target = parseInt(match[0]);
            const suffix = text.replace(match[0], '');
            let current = 0;
            const increment = target / 50;
            
            const updateCounter = () => {
                current += increment;
                if (current < target) {
                    counter.textContent = Math.ceil(current) + suffix;
                    requestAnimationFrame(updateCounter);
                } else {
                    counter.textContent = target + suffix;
                }
            };
            
            // Start animation when element is visible
            const observer = new IntersectionObserver((entries) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        updateCounter();
                        observer.unobserve(entry.target);
                    }
                });
            });
            
            observer.observe(counter);
        }
    });
}

animateCounters();

// ===================================
// Console Message
// ===================================

console.log('%c🚀 Sira.TalabatReviewsSync Documentation', 'color: #2563eb; font-size: 20px; font-weight: bold;');
console.log('%cدليل شامل لفهم وتطوير نظام مزامنة الآراء', 'color: #64748b; font-size: 14px;');
console.log('%c💡 Tip: استخدم Ctrl+F للبحث في الصفحة', 'color: #10b981; font-size: 12px;');

// ===================================
// Performance Monitoring (Optional)
// ===================================

window.addEventListener('load', function() {
    const loadTime = window.performance.timing.domContentLoadedEventEnd - window.performance.timing.navigationStart;
    console.log(`⚡ Page loaded in ${loadTime}ms`);
});
