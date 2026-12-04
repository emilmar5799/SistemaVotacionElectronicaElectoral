package main

import (
	"log"
	"net"

	"github.com/bolivia-voting/backend/db"
	"github.com/bolivia-voting/backend/pb"
	"github.com/bolivia-voting/backend/server"
	"github.com/joho/godotenv"
	"google.golang.org/grpc"
	"google.golang.org/grpc/reflection"
)

func main() {
	if err := godotenv.Load(); err != nil {
		log.Println("No .env file found, relying on system environment variables")
	}

	if err := db.Connect(); err != nil {
		log.Fatalf("Database connection failed: %v", err)
	}
	defer db.Close()
	log.Println("Connected to Supabase database")

	lis, err := net.Listen("tcp", ":9090")
	if err != nil {
		log.Fatalf("failed to listen: %v", err)
	}

	s := grpc.NewServer()

	votingServer := server.NewVotingServer()
	pb.RegisterVotingServiceServer(s, votingServer)

	// Enable gRPC reflection for debugging with tools like grpcurl
	reflection.Register(s)

	log.Printf("gRPC server listening at %v", lis.Addr())
	if err := s.Serve(lis); err != nil {
		log.Fatalf("failed to serve: %v", err)
	}
}
