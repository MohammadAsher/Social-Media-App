let isSignup = false;

// ELEMENTS
const formTitle = document.getElementById("formTitle");
const toggleBtn = document.getElementById("toggleBtn");
const toggleText = document.getElementById("toggleText");
const nameField = document.getElementById("nameField");
const submitBtn = document.getElementById("submitBtn");

// CHANGE LOGIN ↔ SIGNUP
toggleBtn.addEventListener("click", () => {
  isSignup = !isSignup;

  if (isSignup) {
    formTitle.innerText = "Sign Up";
    toggleText.innerText = "Already have an account?";
    toggleBtn.innerText = "Login";
    nameField.classList.remove("hidden");
    submitBtn.innerText = "Sign Up";
  } else {
    formTitle.innerText = "Login";
    toggleText.innerText = "Don't have an account?";
    toggleBtn.innerText = "Sign Up";
    nameField.classList.add("hidden");
    submitBtn.innerText = "Login";
  }
});

// FORM SUBMIT
document.getElementById("authForm").addEventListener("submit", (e) => {
  e.preventDefault();

  const name = document.getElementById("name").value;
  const email = document.getElementById("email").value;
  const password = document.getElementById("password").value;

  // validation
  if (!email || !password || (isSignup && !name)) {
    alert("Please fill all fields");
    return;
  }

  if (isSignup) {
    // SAVE USER IN LOCAL STORAGE
    const user = { name, email, password };
    localStorage.setItem("user", JSON.stringify(user));

    alert("Signup Successful! Now Login.");
    toggleBtn.click();
  } else {
    // LOGIN CHECK
    const savedUser = JSON.parse(localStorage.getItem("user"));

    if (!savedUser) {
      alert("No user found! Please Sign Up first.");
      return;
    }

    if (savedUser.email === email && savedUser.password === password) {
      alert("Login Successful!");
      window.location.href = "home.html"; 
    } else {
      alert("Incorrect email or password");
    }
  }
});
