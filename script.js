// ---------------- SIGNUP ----------------
function signup() {
    let username = document.getElementById("su-username").value.trim();
    let email = document.getElementById("su-email").value.trim();
    let password = document.getElementById("su-password").value.trim();

    if(!username || !email || !password) return alert("Fill all fields!");

    let users = JSON.parse(localStorage.getItem("users")) || [];

    if(users.some(u=>u.username===username)) return alert("Username taken!");
    if(users.some(u=>u.email===email)) return alert("Email already registered!");

    users.push({username, email, password, posts: []});
    localStorage.setItem("users", JSON.stringify(users));

    alert("Signup successful!");
    window.location.href="index.html";
}

// ---------------- LOGIN ----------------
function login() {
    let input = document.getElementById("li-username").value.trim();
    let password = document.getElementById("li-password").value.trim();

    let users = JSON.parse(localStorage.getItem("users")) || [];
    let found = users.find(u=>(u.username===input || u.email===input) && u.password===password);
    if(!found) return alert("Invalid credentials!");

    localStorage.setItem("currentUser", found.username);
    window.location.href="home.html";
}

// ---------------- LOAD HOME ----------------
function loadHome() {
    let user = localStorage.getItem("currentUser");
    if(!user) window.location.href="index.html";
    document.getElementById("userName").innerText = user;
    displayFeed();
}

// ---------------- ADD POST ----------------
function addPost() {
    let text = document.getElementById("postText").value.trim();
    let imageFile = document.getElementById("postImage").files[0];

    if(!text && !imageFile) return alert("Add text or image!");

    const createPost = (imgData=null) => {
        let users = JSON.parse(localStorage.getItem("users"));
        let current = users.find(u=>u.username===localStorage.getItem("currentUser"));

        let postID = Date.now();
        let post = {
            id: postID,
            user: current.username,
            text,
            image: imgData,
            likes: [],
            comments: [],
            createdAt: new Date().toLocaleString()
        };

        current.posts.unshift(post);
        localStorage.setItem("users", JSON.stringify(users));

        document.getElementById("postText").value="";
        document.getElementById("postImage").value="";
        displayFeed();
    };

    if(imageFile){
        let reader = new FileReader();
        reader.onload = function(e){
            createPost(e.target.result);
        };
        reader.readAsDataURL(imageFile);
    } else {
        createPost();
    }
}

// ---------------- DISPLAY FEED ----------------
function displayFeed() {
    let feed = document.getElementById("feed");
    feed.innerHTML="";

    let users = JSON.parse(localStorage.getItem("users"));
    let allPosts = [];
    users.forEach(u=>allPosts.push(...u.posts));

    let search = document.getElementById("searchInput")?.value.toLowerCase() || "";
    if(search) allPosts = allPosts.filter(p=>p.text.toLowerCase().includes(search));

    let sort = document.getElementById("sortFilter")?.value || "latest";
    if(sort==="latest") allPosts.sort((a,b)=>b.id-a.id);
    else if(sort==="oldest") allPosts.sort((a,b)=>a.id-b.id);
    else if(sort==="mostLiked") allPosts.sort((a,b)=>b.likes.length - a.likes.length);

    allPosts.forEach(post => {
        let currentUser = localStorage.getItem("currentUser");
        let liked = post.likes.includes(currentUser);

        let div = document.createElement("div");
        div.className="bg-white rounded-lg shadow-md p-4";

        div.innerHTML=`
            <div class="flex justify-between items-center mb-2">
                <div class="flex items-center space-x-2">
                    <img src="https://i.pravatar.cc/40?u=${post.user}" alt="avatar" class="rounded-full w-10 h-10"/>
                    <p class="font-semibold">${post.user}</p>
                </div>
                <small class="text-gray-500">${post.createdAt}</small>
            </div>
            <p class="text-gray-800 mb-2">${post.text}</p>
            ${post.image ? `<img src="${post.image}" class="rounded-lg w-full object-contain mb-2"/>` : ""}
            <div class="flex items-center space-x-2">
                <button onclick="toggleLike(${post.id})" class="px-3 py-1 rounded-full ${liked?'bg-red-500 text-white':'bg-blue-500 text-white'} transition">
                    ${liked?'❤️ Liked':'👍 Like'} (${post.likes.length})
                </button>
                ${post.user===currentUser ? `<button onclick="deletePost(${post.id})" class="px-3 py-1 rounded-full bg-gray-500 text-white hover:bg-gray-600 transition">Delete</button>`:""}
            </div>
        `;

        feed.appendChild(div);
    });
}

// ---------------- LIKE TOGGLE ----------------
function toggleLike(postID) {
    let currentUser = localStorage.getItem("currentUser");
    let users = JSON.parse(localStorage.getItem("users"));
    let postOwner = users.find(u=>u.posts.some(p=>p.id===postID));
    let post = postOwner.posts.find(p=>p.id===postID);

    if(post.likes.includes(currentUser)){
        post.likes = post.likes.filter(u=>u!==currentUser);
    } else {
        post.likes.push(currentUser);
    }

    localStorage.setItem("users", JSON.stringify(users));
    displayFeed();
}

// ---------------- DELETE POST ----------------
function deletePost(postID) {
    if(!confirm("Are you sure to delete this post?")) return;
    let users = JSON.parse(localStorage.getItem("users"));
    let postOwner = users.find(u=>u.posts.some(p=>p.id===postID));
    postOwner.posts = postOwner.posts.filter(p=>p.id!==postID);
    localStorage.setItem("users", JSON.stringify(users));
    displayFeed();
}

// ---------------- LOGOUT ----------------
function logout() {
    localStorage.removeItem("currentUser");
    window.location.href="index.html";
}
