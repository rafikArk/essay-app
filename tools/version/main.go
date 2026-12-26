// Command version prints the app version. The package script reads it.
package main

import (
	"fmt"

	"essayapp/internal/app"
)

func main() {
	fmt.Println(app.Version)
}
