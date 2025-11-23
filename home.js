// AUTH CHECK
const user = JSON.parse(localStorage.getItem("user"));
if (!user) window.location.href = "index.html";

// LOAD POSTS
let posts = JSON.parse(localStorage.getItem("posts")) || [];
displayPosts();

// ADD POST
function addPost() {
  const input = document.getElementById("postInput");
  const text = input.value.trim();

  if (!text) {
    alert("Post cannot be empty!");
    return;
  }

  const newPost = {
    id: Date.now(),
    text,
    likes: 0,
    liked: false,
  };

  posts.unshift(newPost);
  localStorage.setItem("posts", JSON.stringify(posts));

  input.value = "";
  displayPosts();
}

// DISPLAY POSTS
function displayPosts() {
  const feed = document.getElementById("feed");
  feed.innerHTML = "";

  posts.forEach((post) => {
    feed.innerHTML += `
      <div class="bg-white p-4 rounded shadow">
        <p class="text-gray-800">${post.text}</p>

        <button 
          class="mt-2 text-blue-600 font-semibold"
          onclick="likePost(${post.id})">
          ${post.liked ? "❤️ Liked" : "👍 Like"} (${post.likes})
        </button>
      </div>
    `;
  });
}

// LIKE POST
function likePost(id) {
  posts = posts.map((post) => {
    if (post.id === id) {
      post.liked = !post.liked;
      post.likes += post.liked ? 1 : -1;
    }
    return post;
  });

  localStorage.setItem("posts", JSON.stringify(posts));
  displayPosts();
}

// LOGOUT
function logout() {
  localStorage.removeItem("user");
  window.location.href = "index.html";
}
