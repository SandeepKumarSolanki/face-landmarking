import React, { useState } from 'react';
import { images } from '../assets/assets';
import Modal from './Modal';
import {
  Flex,
  View,
  Heading,
  Grid,
  Image,
  Button,
  Text
} from '@adobe/react-spectrum';

const ImageSection = () => {
  const [selectedImage, setSelectedImage] = useState(null);
  const [inputFile, setInputFile] = useState(null);

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setInputFile(URL.createObjectURL(file));
    }
  };

  return (
    <Flex direction="row" height="100vh" gap="size-200" padding="size-200" backgroundColor="gray-200">

      <View
        flex={1}
        overflow="auto"
        backgroundColor="gray-50"
        borderRadius="medium"
        padding="size-200"
        UNSAFE_style={{ boxShadow: '0 2px 6px rgba(0,0,0,0.15)' }}
      >
        <Heading level={3} marginBottom="size-200">
          Image Gallery
        </Heading>

        <Grid columns={['1fr', '1fr', '1fr']} gap="size-200">
          {images.map((image) => (
            <div
              key={image.id} 
              onClick={() => {
                setSelectedImage(image);
              }} 
            >
              <View
                borderRadius="medium"
                overflow="hidden"
                UNSAFE_style={{
                  cursor: 'pointer',
                  border: '1px solid var(--spectrum-global-color-gray-300)',
                  transition: '0.2s',
                }}
              >
                <Image
                  src={image.img}
                  alt={image.title || 'Image'}
                  objectFit="cover"
                  width="100%"
                  height="size-2400"
                />
              </View>
            </div>
          ))}
        </Grid>

      </View>

      {selectedImage && (
        <Modal
          id={selectedImage.id}
          img={selectedImage.img}
          onClose={() => setSelectedImage(null)}
        />
      )}

      <View
        width="10%"
        backgroundColor="gray-100"
        borderRadius="medium"
        padding="size-400"
        UNSAFE_style={{ boxShadow: '0 2px 6px rgba(0,0,0,0.15)' }}
      >
        <Heading level={2}>Choose Image for Face Marker</Heading>

        <input
          type="file"
          accept="image/*"
          id="fileInput"
          style={{ display: 'none' }}
          onChange={handleFileChange}
        />
        <Button
          variant="primary"
          marginTop="size-200"
          padding="size-200"
          onPress={() => document.getElementById('fileInput').click()}
        >
          Upload Image
        </Button>

        {inputFile && (
          <Modal
            id={Math.random()}
            img={inputFile}
            onClose={() => setInputFile(null)}
          />
        )}
      </View>

      
    </Flex>
  );
};

export default ImageSection;
