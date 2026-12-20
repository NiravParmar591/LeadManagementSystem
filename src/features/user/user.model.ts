import mongoose, { HydratedDocument, Model, Schema } from "mongoose";
import bcrypt from "bcrypt";
import { genHash } from "../shared/shared";

export type Role = "Admin" | "Manager" | "BDE";

export interface IUser {
    username: string;
    email: string;
    phone: string;
    password: string;
    refreshTokenHash?: string | null;
    role: Role;
    managerId?: mongoose.Types.ObjectId | null;
    lastUpdatedBy?: mongoose.Types.ObjectId | null;
    active: boolean;

    createdAt: Date;
    updatedAt: Date;

    isDeleted: boolean;
    deletedAt: Date | null;
}

export interface IUserMethods {
    checkPassword: (password: string) => Promise<boolean>;
    matchRefToken: (token: string) => Promise<boolean>;
}

export type IUserDoc = HydratedDocument<IUser, IUserMethods>;

export type IUserModel = Model<IUser, {}, IUserMethods>;

const userSchema = new Schema<IUser, IUserModel, IUserMethods>({
    username: {
        type: String,
        unique: true,
        required: true,
        trim: true,
    },
    email: {
        type: String,
        unique: true,
        required: true,
        lowercase: true,
        trim: true,
    },
    phone: {
        type: String,
        unique: true,
        required: true,
        trim: true,
    },
    password: {
        type: String,
        required: true,
        select: false
    },
    refreshTokenHash: {
        type: String,
        default: null,
        select: false
    },
    role: {
        type: String,
        enum: ["Admin", "Manager", "BDE"],
        default: "BDE",
    },
    managerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null
    },
    lastUpdatedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null
    },
    active: {
        type: Boolean,
        default: true
    },

    isDeleted: {
        type: Boolean,
        default: false
    },
    deletedAt: {
        type: Date,
        default: null
    }
}, {
    timestamps: true,
    versionKey: false,
    toObject: {
        transform(doc, ret) {
            const obj = ret as Record<string, unknown>;
            delete obj.password;
            delete obj.refreshTokenHash;
            return obj;
        }
    }
});

userSchema.pre("save", async function () {
    if (!this.isModified("password")) return;
    this.password = await bcrypt.hash(this.password, 12);
});

userSchema.method("checkPassword", async function (password: string): Promise<boolean> {
    return await bcrypt.compare(password, this.password);
});

userSchema.method("matchRefToken", async function (token: string): Promise<boolean> {
    return await (this.refreshTokenHash === genHash(token));
});

const User = mongoose.model<IUser, IUserModel>("User", userSchema);
export default User;