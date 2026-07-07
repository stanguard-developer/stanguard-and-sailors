/* ============================================================
   Stanguard & Sailors — public site script
   ============================================================ */

document.addEventListener("DOMContentLoaded", function () {

  // mobile menu
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.querySelector(".main-nav");
  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      nav.classList.toggle("open");
    });
  }

  // footer year
  document.querySelectorAll("[data-year]").forEach(function (e) {
    e.textContent = new Date().getFullYear();
  });

  // if the user is logged in — hide "Log in" and point the button to the dashboard
  if (typeof Auth !== "undefined") {
    var u = Auth.current();
    if (u) {
      var loginLink = document.querySelector(".login-link");
      var signupBtn = document.querySelector(".signup-btn");
      if (loginLink) loginLink.style.display = "none";
      if (signupBtn) {
        signupBtn.textContent = "My dashboard";
        signupBtn.href = signupBtn.getAttribute("data-app") || "app/dashboard.html";
      }
    }
  }

  // contact form (demo)
  var contactForm = document.getElementById("contact-form");
  if (contactForm) {
    contactForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var ok = contactForm.querySelector(".form-ok");
      ok.textContent = "Thank you for your message. We will get back to you within one business day.";
      ok.classList.add("show");
      contactForm.reset();
    });
  }

  // login form
  var loginForm = document.getElementById("login-form");
  if (loginForm) {
    loginForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var err = loginForm.querySelector(".form-error");
      var res = Auth.login(
        document.getElementById("li-email").value,
        document.getElementById("li-pass").value
      );
      if (res.ok) {
        window.location.href = "app/" + Auth.homeFor(res.user);
      } else {
        err.textContent = res.error;
        err.classList.add("show");
      }
    });
  }

  // signup form
  var signupForm = document.getElementById("signup-form");
  if (signupForm) {
    signupForm.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var err = signupForm.querySelector(".form-error");
      var res = Auth.register({
        name: document.getElementById("su-name").value,
        email: document.getElementById("su-email").value,
        pass: document.getElementById("su-pass").value,
        pass2: document.getElementById("su-pass2").value,
        plan: document.getElementById("su-plan") ? document.getElementById("su-plan").value : null,
        refCode: document.getElementById("su-refcode") ? document.getElementById("su-refcode").value : null
      });
      if (res.ok) {
        window.location.href = "app/dashboard.html";
      } else {
        err.textContent = res.error;
        err.classList.add("show");
      }
    });
  }
});
