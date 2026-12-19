package store

import (
	"context"
	"errors"
	"fmt"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
	"go.mongodb.org/mongo-driver/v2/mongo/options"
)

var (
	ErrEmailTaken = errors.New("email already registered")
	ErrNotFound   = errors.New("user not found")
)

type User struct {
	ID           bson.ObjectID `bson:"_id,omitempty" json:"id"`
	Name         string        `bson:"name" json:"name"`
	Email        string        `bson:"email" json:"email"`
	PasswordHash string        `bson:"password_hash" json:"-"`
	CreatedAt    time.Time     `bson:"created_at" json:"created_at"`
	LastLoginAt  time.Time     `bson:"last_login_at" json:"-"`
}

// Connect opens a client and pings it, so a bad URI fails at startup, not on the first request.
func Connect(ctx context.Context, uri, dbName string) (*mongo.Database, func(context.Context) error, error) {
	client, err := mongo.Connect(options.Client().
		ApplyURI(uri).
		SetAppName("finanalytics-api").
		SetServerSelectionTimeout(10 * time.Second))
	if err != nil {
		return nil, nil, err
	}
	pingCtx, cancel := context.WithTimeout(ctx, 15*time.Second)
	defer cancel()
	if err := client.Ping(pingCtx, nil); err != nil {
		_ = client.Disconnect(context.Background())
		return nil, nil, fmt.Errorf("ping: %w", err)
	}
	return client.Database(dbName), client.Disconnect, nil
}

type Users struct{ c *mongo.Collection }

func NewUsers(db *mongo.Database) *Users { return &Users{c: db.Collection("users")} }

func (u *Users) EnsureIndexes(ctx context.Context) error {
	_, err := u.c.Indexes().CreateOne(ctx, mongo.IndexModel{
		Keys:    bson.D{{Key: "email", Value: 1}},
		Options: options.Index().SetUnique(true).SetName("email_unique"),
	})
	return err
}

func (u *Users) Create(ctx context.Context, user *User) error {
	res, err := u.c.InsertOne(ctx, user)
	if mongo.IsDuplicateKeyError(err) {
		return ErrEmailTaken
	}
	if err != nil {
		return err
	}
	user.ID = res.InsertedID.(bson.ObjectID)
	return nil
}

func (u *Users) ByEmail(ctx context.Context, email string) (*User, error) {
	return u.findOne(ctx, bson.D{{Key: "email", Value: email}})
}

func (u *Users) ByID(ctx context.Context, id string) (*User, error) {
	oid, err := bson.ObjectIDFromHex(id)
	if err != nil {
		return nil, ErrNotFound
	}
	return u.findOne(ctx, bson.D{{Key: "_id", Value: oid}})
}

// RecordLogin stamps the login time and, when given, swaps in an upgraded password hash.
func (u *Users) RecordLogin(ctx context.Context, id bson.ObjectID, newHash string) error {
	set := bson.D{{Key: "last_login_at", Value: time.Now().UTC()}}
	if newHash != "" {
		set = append(set, bson.E{Key: "password_hash", Value: newHash})
	}
	_, err := u.c.UpdateByID(ctx, id, bson.D{{Key: "$set", Value: set}})
	return err
}

func (u *Users) findOne(ctx context.Context, filter bson.D) (*User, error) {
	var user User
	err := u.c.FindOne(ctx, filter).Decode(&user)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return nil, ErrNotFound
	}
	if err != nil {
		return nil, err
	}
	return &user, nil
}
