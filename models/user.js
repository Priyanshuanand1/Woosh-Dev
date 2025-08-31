const mongoose = require("mongoose")
mongoose.connect("mongodb+srv://priyanshu:uISiTuplR4NA1UGi@authtestapp.gkuoiq6.mongodb.net/Postwebsite?retryWrites=true&w=majority&appName=Postwebsite")

const userSchema = mongoose.Schema({
    username: String,
    name: String,
    age: Number,
    email: String,
    password: String,
    profilepic: {
        type : String,
        default: "default.png"
    },
    posts: [
        {type: mongoose.Schema.Types.ObjectId, ref: "post"}, 
    ]
})

module.exports = mongoose.model("user", userSchema);