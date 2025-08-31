const express = require("express");
const app = express();
const mongoose = require("mongoose");
const userModel = require("./models/user");
const postModel = require("./models/post");
const path = require("path");

const cookieParser = require("cookie-parser");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const upload = require("./config/multerconfig");

app.set("view engine", "ejs");
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, "public")));

function isLoggedIn(req, res, next) {
  if (!req.cookies.token) return res.redirect("/login");

  try {
    const data = jwt.verify(req.cookies.token, "shhhh");
    req.user = data;
    next();
  } catch (err) {
    return res.redirect("/login");
  }
}

app.get("/", (req, res) => {
  res.render("index");
});

app.get("/login", (req, res) => {
  res.render("login");
});

app.post("/register", async (req, res) => {
  const { email, password, username, name, age } = req.body;
  const existingUser = await userModel.findOne({ email });
  if (existingUser) return res.status(500).send("User already registered");

  bcrypt.genSalt(10, (err, salt) => {
    bcrypt.hash(password, salt, async (err, hash) => {
      const user = await userModel.create({
        username,
        email,
        age,
        name,
        password: hash,
      });

      const token = jwt.sign({ email, userid: user._id }, "shhhh");
      res.cookie("token", token);
      res.redirect("/profile");
    });
  });
});

app.post("/login", async (req, res) => {
  const { email, password } = req.body;
  const user = await userModel.findOne({ email });
  if (!user) return res.status(500).send("Invalid credentials");

  bcrypt.compare(password, user.password, (err, result) => {
    if (err || !result) return res.redirect("/login");

    const token = jwt.sign({ email, userid: user._id }, "shhhh");
    res.cookie("token", token);
    res.redirect("/profile");
  });
});

app.get("/logout", (req, res) => {
  res.cookie("token", "");
  res.redirect("/login");
});

app.get("/profile", isLoggedIn, async (req, res) => {
  const user = await userModel.findOne({ email: req.user.email });

  const posts = await postModel
    .find({ user: user._id })
    .populate("user")
    .sort({ createdAt: -1 });

  res.render("profile", { user, posts });
});

app.post("/update-profile-pic", isLoggedIn, upload.single("image"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).send("No image uploaded");

    const user = await userModel.findOne({ email: req.user.email });
    user.profilepic = req.file.filename;
    await user.save();

    res.redirect("/profile");
  } catch (err) {
    console.error("Error updating profile picture:", err);
    res.status(500).send("Something went wrong while updating your profile picture.");
  }
});

app.post("/post", isLoggedIn, async (req, res) => {
  const user = await userModel.findOne({ email: req.user.email });
  const { content } = req.body;

  const post = await postModel.create({
    user: user._id,
    content,
    likes: [],
  });

  user.posts.push(post._id);
  await user.save();
  res.redirect("/profile");
});

app.get("/like/:id", isLoggedIn, async (req, res) => {
  const post = await postModel.findById(req.params.id);
  const userId = req.user.userid;

  if (!post.likes) post.likes = [];

  const index = post.likes.indexOf(userId);
  if (index === -1) {
    post.likes.push(userId);
  } else {
    post.likes.splice(index, 1);
  }

  await post.save();
  res.redirect("/profile");
});

app.get("/edit/:id", isLoggedIn, async (req, res) => {
  const post = await postModel.findById(req.params.id).populate("user");
  res.render("edit", { post });
});

app.post("/update/:id", isLoggedIn, async (req, res) => {
  await postModel.findByIdAndUpdate(req.params.id, { content: req.body.content });
  res.redirect("/profile");
});

app.get("/delete/:id", isLoggedIn, async (req, res) => {
  try {
    const post = await postModel.findById(req.params.id);

    if (post.user.toString() !== req.user.userid) {
      return res.status(403).send("Unauthorized");
    }

    await postModel.findByIdAndDelete(req.params.id);

    await userModel.findByIdAndUpdate(req.user.userid, {
      $pull: { posts: req.params.id },
    });

    res.redirect("/profile");
  } catch (err) {
    console.error("Error deleting post:", err);
    res.status(500).send("Something went wrong while deleting the post.");
  }
});

app.listen(3000, () => {
  console.log("Server running on http://localhost:3000");
});